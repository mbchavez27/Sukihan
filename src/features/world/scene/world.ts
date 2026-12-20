import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import type { CityId } from "@/features/game-data";
import { isCityId } from "@/features/game-data";
import type { WorldView } from "../domain/world-view";
import { CityMarkers } from "./city-markers";
import { createIslands } from "./islands";
import { createOcean } from "./ocean";
import { Storms } from "./storms";
import { createScenery } from "./trees";
import { SupplyRoutes } from "./supply-routes";

/** Real seconds for one sunrise-to-sunrise cycle; independent of game speed so it never strobes. */
const LIGHT_CYCLE_SECONDS = 120;
const TAP_SLOP_PX = 8;

export interface WorldHandlers {
  readonly onSelectCity: (id: CityId | undefined) => void;
}

/** The WebGL map: islands, water, cities, routes and weather, with an orbiting camera. */
export class World {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly labels = new CSS2DRenderer();
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(40, 1, 0.5, 600);
  private readonly controls: OrbitControls;
  private readonly sun = new THREE.DirectionalLight("#fff1d6", 2.4);
  private readonly hemi = new THREE.HemisphereLight("#fff6e0", "#7a8f5c", 1.3);
  private readonly ocean = createOcean();
  private readonly markers: CityMarkers;
  private readonly routes = new SupplyRoutes();
  private readonly storms = new Storms();
  private readonly raycaster = new THREE.Raycaster();
  private readonly resizeObserver: ResizeObserver;
  private flight?: { from: THREE.Vector3; to: THREE.Vector3; camFrom: THREE.Vector3; camTo: THREE.Vector3; t: number };
  private downAt?: { x: number; y: number };
  private lastTime = 0;
  private night = 0;

  constructor(private readonly container: HTMLElement, private readonly handlers: WorldHandlers) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.domElement.className = "world-canvas";
    this.labels.domElement.className = "world-labels";
    container.append(this.renderer.domElement, this.labels.domElement);

    this.scene.background = new THREE.Color("#e9e2cf");
    this.scene.fog = new THREE.Fog("#e9e2cf", 90, 240);

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 1, far: 260 });
    this.scene.add(this.sun, this.sun.target, this.hemi);

    this.markers = new CityMarkers((id) => this.handlers.onSelectCity(id));
    this.scene.add(this.ocean.mesh, createIslands(), createScenery(), this.markers.group, this.routes.group, this.storms.group);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 8, maxDistance: 170, maxPolarAngle: 1.25, minPolarAngle: 0.25, screenSpacePanning: false, zoomToCursor: true });
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    this.controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    this.camera.position.set(0, 120, 95);

    const el = this.renderer.domElement;
    el.addEventListener("pointerdown", (e) => { this.downAt = { x: e.clientX, y: e.clientY }; this.flight = undefined; });
    el.addEventListener("pointerup", (e) => this.handleTap(e));

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }

  sync(view: WorldView): void {
    this.markers.sync(view);
    this.routes.sync(view, (id) => this.markers.positionOf(id));
    this.storms.sync(view.stormGroups);
  }

  /** Glides the camera to a city, keeping the current viewing angle. */
  focusCity(id: CityId, distance = 30): void {
    const target = this.markers.positionOf(id);
    if (!target) return;
    const offset = this.camera.position.clone().sub(this.controls.target).setLength(distance);
    this.flight = { from: this.controls.target.clone(), to: target, camFrom: this.camera.position.clone(), camTo: target.clone().add(offset), t: 0 };
  }

  /** Called every animation frame. */
  frame(timeMs: number): void {
    const time = timeMs / 1000, dt = Math.min(0.1, time - (this.lastTime || time));
    this.lastTime = time;
    this.updateFlight(dt);
    this.updateLighting(time);
    this.controls.update();
    const dist = this.camera.position.distanceTo(this.controls.target);
    this.ocean.update(time, this.night);
    this.markers.frame(time, this.night, dist);
    this.markers.growBuildings(dt);
    this.routes.frame(time);
    this.storms.frame(dt);
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
  }

  /** 0 at noon, 1 at midnight. Exposed so the HUD clock can match the sky. */
  get nightAmount(): number { return this.night; }

  private updateLighting(time: number): void {
    // Starts mid-morning so the first look at the map is in daylight.
    const phase = (time / LIGHT_CYCLE_SECONDS + 0.2) % 1;
    const sunHeight = Math.sin(phase * Math.PI * 2);
    this.night = THREE.MathUtils.clamp(0.2 - sunHeight * 0.6, 0, 0.45);
    const angle = phase * Math.PI * 2;
    this.sun.position.set(Math.cos(angle) * 90, 30 + Math.max(0, sunHeight) * 80, 50);
    this.sun.intensity = 2.4 * (1 - this.night);
    this.sun.color.set(sunHeight < 0.3 ? "#ffbe8a" : "#fff1d6");
    this.hemi.intensity = 1.35 - this.night * 0.8;
    const sky = new THREE.Color("#e9e2cf").lerp(new THREE.Color("#3a3f5c"), this.night);
    (this.scene.background as THREE.Color).copy(sky);
    this.scene.fog?.color.copy(sky);
  }

  private updateFlight(dt: number): void {
    const f = this.flight;
    if (!f) return;
    f.t = Math.min(1, f.t + dt * 1.4);
    const k = 1 - (1 - f.t) ** 3;
    this.controls.target.lerpVectors(f.from, f.to, k);
    this.camera.position.lerpVectors(f.camFrom, f.camTo, k);
    if (f.t >= 1) this.flight = undefined;
  }

  private handleTap(e: PointerEvent): void {
    const down = this.downAt;
    this.downAt = undefined;
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > TAP_SLOP_PX) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = this.raycaster.intersectObjects(this.markers.hitTargets, false)[0];
    const id: unknown = hit?.object.userData.cityId;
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
