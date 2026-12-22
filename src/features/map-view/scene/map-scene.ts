import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { CITIES, isCityId, type CityId } from "@/features/game-data";
import { franchiseStatus, type FranchiseStatus, type GameState } from "@/features/restaurant";
import { LAND_HEIGHT, toWorld } from "../domain/geo";
import { createCities, createClouds, createCountryside, createIslands, createLandmarks, createRoads } from "./terrain";

const OCEAN_VERTEX = /* glsl */ `
  varying vec2 vWorld;
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const OCEAN_FRAGMENT = /* glsl */ `
  uniform float uTime; varying vec2 vWorld;
  void main() {
    float waves = sin(vWorld.x * 0.35 + uTime * 0.6) * sin(vWorld.y * 0.28 - uTime * 0.45) + 0.5 * sin((vWorld.x + vWorld.y) * 0.9 + uTime * 1.3);
    vec3 color = mix(vec3(0.16, 0.54, 0.65), vec3(0.44, 0.82, 0.81), 0.25 + 0.08 * waves);
    float glint = smoothstep(0.985, 1.0, sin(vWorld.x * 2.1 + uTime * 1.7) * sin(vWorld.y * 1.7 - uTime * 1.1));
    color = mix(color, vec3(1.0), glint * 0.18);
    color = mix(color, vec3(0.12, 0.42, 0.55), smoothstep(70.0, 150.0, length(vWorld)));
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** Metro Manila's three cities sit close together; spread their labels so all stay tappable. */
const LABEL_NUDGE: Partial<Record<CityId, readonly [number, number]>> = { mnl: [-2.6, 0.5], qc: [1.6, -1.5], mkt: [0.8, 1.4] };

export interface MapHandlers {
  readonly onSelectCity: (id: CityId | undefined) => void;
}

export interface MapQuality { readonly pixelRatio: number; readonly shadowSize: number }

/** The accurate Philippines: real coastlines, mountains, cities and your franchise branches. */
export class MapScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly sun = new THREE.DirectionalLight("#fff1d6", 2.4);
  private readonly labels = new CSS2DRenderer();
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(38, 1, 0.5, 600);
  private readonly controls: OrbitControls;
  private readonly ocean: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly clouds = createClouds();
  private readonly branches = new THREE.Group();
  private readonly hitTargets: THREE.Mesh[] = [];
  private readonly cityLabels = new Map<CityId, HTMLButtonElement>();
  private readonly selector: THREE.Mesh;
  private readonly raycaster = new THREE.Raycaster();
  private readonly resizeObserver: ResizeObserver;
  private flight?: { fromT: THREE.Vector3; toT: THREE.Vector3; fromP: THREE.Vector3; toP: THREE.Vector3; t: number };
  private downAt?: { x: number; y: number };
  private branchKey = "";
  private lastMs = 0;
  private active = false;

  constructor(private readonly container: HTMLElement, private readonly handlers: MapHandlers, quality: MapQuality) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.domElement.className = "world-canvas map-canvas";
    this.renderer.domElement.setAttribute("aria-label", "Map of the Philippines. Drag to move, pinch or scroll to zoom, tap a city.");
    this.labels.domElement.className = "world-labels map-labels";
    container.append(this.renderer.domElement, this.labels.domElement);

    this.scene.background = new THREE.Color("#e9e2cf");
    this.scene.fog = new THREE.Fog("#e9e2cf", 140, 300);
    const sun = this.sun;
    sun.position.set(40, 90, 50);
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 90, bottom: -90, near: 1, far: 260 });
    this.scene.add(sun, new THREE.HemisphereLight("#fff6e0", "#7a8f5c", 1.3));

    this.ocean = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.ShaderMaterial({ vertexShader: OCEAN_VERTEX, fragmentShader: OCEAN_FRAGMENT, uniforms: { uTime: { value: 0 } } }));
    this.ocean.rotation.x = -Math.PI / 2;
    this.scene.add(this.ocean, createIslands(), createLandmarks(), createRoads(), createCountryside(), createCities(), this.clouds, this.branches);

    const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    for (const city of CITIES) {
      const { x, z } = toWorld(city.lon, city.lat);
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 3, 8), hitMat);
      hit.position.set(x, LAND_HEIGHT + 1, z);
      hit.userData.cityId = city.id;
      this.hitTargets.push(hit);
      this.scene.add(hit);
      const label = document.createElement("button");
      label.className = "map-label";
      label.addEventListener("click", () => this.handlers.onSelectCity(city.id));
      const obj = new CSS2DObject(label);
      const nudge = LABEL_NUDGE[city.id] ?? [0, 0];
      obj.position.set(x + nudge[0], LAND_HEIGHT + 1.4, z + nudge[1]);
      this.scene.add(obj);
      this.cityLabels.set(city.id, label);
    }
    this.selector = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.8, 4), new THREE.MeshStandardMaterial({ color: "#d62f3c", emissive: "#d62f3c", emissiveIntensity: 0.4 }));
    this.selector.rotation.x = Math.PI;
    this.selector.visible = false;
    this.scene.add(this.selector);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 10, maxDistance: 190, maxPolarAngle: 1.2, minPolarAngle: 0.2, screenSpacePanning: false, zoomToCursor: true });
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    this.controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    this.controls.addEventListener("start", () => { this.flight = undefined; });
    const start = toWorld(121.5, 13.5);
    this.controls.target.set(start.x, 0, start.z);
    this.camera.position.set(start.x + 30, 85, start.z + 70);

    const el = this.renderer.domElement;
    el.addEventListener("pointerdown", (e) => { this.downAt = { x: e.clientX, y: e.clientY }; });
    el.addEventListener("pointerup", (e) => this.handleTap(e));
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.setQuality(quality);
    this.setActive(false);
  }

  /** The map keeps its models; only sharpness and shadow detail change. */
  setQuality(q: MapQuality): void {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.pixelRatio));
    this.sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.resize();
  }

  setActive(active: boolean): void {
    this.active = active;
    this.renderer.domElement.hidden = !active;
    this.labels.domElement.hidden = !active;
    if (active) this.resize();
  }

  /** Updates branch markers and the label on every city. */
  sync(s: GameState, selected: CityId | undefined): void {
    const key = s.franchises.map((f) => f.city).join(",");
    if (key !== this.branchKey) { this.branchKey = key; this.buildBranches(s); }
    for (const city of CITIES) {
      const label = this.cityLabels.get(city.id);
      if (!label) continue;
      const status: FranchiseStatus = franchiseStatus(s, city.id);
      label.textContent = city.name;
      label.className = `map-label ${status}${selected === city.id ? " selected" : ""}${city.population < 900 ? " minor" : ""}`;
      label.setAttribute("aria-label", `${city.name}: ${status === "open" ? "your branch" : status === "available" ? "can open a branch" : "locked"}`);
    }
    const sel = selected ? CITIES.find((c) => c.id === selected) : undefined;
    this.selector.visible = !!sel;
    if (sel) { const w = toWorld(sel.lon, sel.lat); this.selector.position.set(w.x, LAND_HEIGHT + 2.6, w.z); }
  }

  focusCity(id: CityId, distance = 26): void {
    const c = CITIES.find((x) => x.id === id);
    if (!c) return;
    const w = toWorld(c.lon, c.lat);
    const target = new THREE.Vector3(w.x, 0, w.z);
    const offset = this.camera.position.clone().sub(this.controls.target).setLength(distance);
    this.flight = { fromT: this.controls.target.clone(), toT: target, fromP: this.camera.position.clone(), toP: target.clone().add(offset), t: 0 };
  }

  frame(timeMs: number): void {
    if (!this.active) return;
    const dt = Math.min(0.1, (timeMs - (this.lastMs || timeMs)) / 1000);
    this.lastMs = timeMs;
    const t = timeMs / 1000;
    this.ocean.material.uniforms.uTime!.value = t;
    for (const c of this.clouds.children) { c.position.x += (c.userData.speed as number) * dt; if (c.position.x > 70) c.position.x = -70; }
    for (const b of this.branches.children) {
      const flag = b.userData.flag as THREE.Object3D | undefined;
      if (flag) flag.rotation.y = Math.sin(t * 3 + b.position.x) * 0.3;
      const ring = b.userData.ring as THREE.Mesh | undefined;
      if (ring) ring.scale.setScalar(1 + 0.15 * Math.sin(t * 2 + b.position.z));
    }
    if (this.selector.visible) { this.selector.position.y = LAND_HEIGHT + 2.6 + Math.sin(t * 3) * 0.2; this.selector.rotation.y = t; }
    const f = this.flight;
    if (f) {
      f.t = Math.min(1, f.t + dt * 1.3);
      const k = f.t * f.t * (3 - 2 * f.t);
      this.controls.target.lerpVectors(f.fromT, f.toT, k);
      this.camera.position.lerpVectors(f.fromP, f.toP, k);
      if (f.t >= 1) this.flight = undefined;
    }
    this.controls.update();
    const dist = this.camera.position.distanceTo(this.controls.target);
    this.labels.domElement.classList.toggle("far", dist > 110);
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
  }

  private buildBranches(s: GameState): void {
    this.branches.clear();
    const wall = new THREE.MeshStandardMaterial({ color: "#fbf3e2", flatShading: true });
    const coral = new THREE.MeshStandardMaterial({ color: "#d62f3c", flatShading: true });
    const ringMat = new THREE.MeshBasicMaterial({ color: "#ffd27a", transparent: true, opacity: 0.6, depthWrite: false });
    for (const f of s.franchises) {
      const c = CITIES.find((x) => x.id === f.city);
      if (!c) continue;
      const { x, z } = toWorld(c.lon, c.lat);
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.55), wall);
      body.position.y = 0.25;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.4, 4), coral);
      roof.position.y = 0.7;
      roof.rotation.y = Math.PI / 4;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.6, 5), new THREE.MeshStandardMaterial({ color: "#2b2622" }));
      pole.position.set(0.45, 0.8, 0);
      const flag = new THREE.Group();
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.02), coral);
      cloth.position.set(0.25, 0, 0);
      flag.add(cloth);
      flag.position.set(0.45, 1.45, 0);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 32), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      g.add(body, roof, pole, flag, ring);
      for (const m of [body, roof, pole]) m.castShadow = true;
      g.userData = { flag, ring };
      g.position.set(x + 0.4, LAND_HEIGHT, z + 0.5);
      this.branches.add(g);
    }
  }

  private handleTap(e: PointerEvent): void {
    const down = this.downAt;
    this.downAt = undefined;
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.raycaster.setFromCamera(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), this.camera);
    const id: unknown = this.raycaster.intersectObjects(this.hitTargets, false)[0]?.object.userData.cityId;
    this.handlers.onSelectCity(typeof id === "string" && isCityId(id) ? id : undefined);
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.labels.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
