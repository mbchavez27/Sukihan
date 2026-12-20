import * as THREE from "three";
import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { CITIES, FORMATS, type CityId, type FormatId } from "@/features/game-data";
import { buildingsKey, type CityView, type InfoView, type WorldView } from "../domain/world-view";
import { LAND_HEIGHT, toWorld } from "./projection";

const BUILDING_HEIGHT: Readonly<Record<FormatId, number>> = { eatery: 0.7, kiosk: 0.55, diner: 1.2, cloud: 0.9, fine: 1.9 };
const RAMPS: Readonly<Record<InfoView, readonly [string, string]>> = {
  default: ["#fbf3e2", "#e2704f"],
  awareness: ["#d8d2c4", "#e2704f"],
  wealth: ["#3a6ea5", "#62e08a"],
  competition: ["#62e08a", "#ff5f5f"],
  profit: ["#ff5f5f", "#62e08a"],
};

interface Marker {
  readonly root: THREE.Group;
  readonly plate: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  readonly ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  /** Ground wash shown only in info views, like a city-builder overlay. */
  readonly halo: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  readonly buildings: THREE.Group;
  readonly label: HTMLDivElement;
  readonly labelObject: CSS2DObject;
  readonly population: number;
  key: string;
  awareness: number;
}

/** Markers, buildings, awareness glow and labels for all 21 cities. */
export class CityMarkers {
  readonly group = new THREE.Group();
  readonly hitTargets: THREE.Object3D[] = [];
  private readonly markers = new Map<CityId, Marker>();
  private readonly formatMaterials = new Map<FormatId, THREE.MeshStandardMaterial>();
  private readonly walls = new THREE.MeshStandardMaterial({ color: "#fbf3e2", flatShading: true, emissive: "#ffd27a", emissiveIntensity: 0 });
  private readonly selector: THREE.Mesh;
  private selected?: CityId;

  constructor(onLabelTap: (id: CityId) => void) {
    for (const [id, f] of Object.entries(FORMATS)) {
      this.formatMaterials.set(id as FormatId, new THREE.MeshStandardMaterial({ color: f.color, emissive: f.color, emissiveIntensity: 0, flatShading: true, roughness: 0.6 }));
    }
    const hitMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    for (const city of CITIES) {
      const { x, z } = toWorld(city.lon, city.lat);
      const root = new THREE.Group();
      root.position.set(x, LAND_HEIGHT + 0.15, z);
      const radius = 0.4 + Math.sqrt(city.population) / 85;
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.1, 0.14, 6), new THREE.MeshStandardMaterial({ color: "#fbf3e2", flatShading: true }));
      plate.receiveShadow = true;
      const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 1.25, radius * 1.6, 32), new THREE.MeshBasicMaterial({ color: "#fff1c9", transparent: true, opacity: 0, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.09;
      const halo = new THREE.Mesh(new THREE.CircleGeometry(1.6 + Math.sqrt(city.population) / 18, 40), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false }));
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.05;
      halo.visible = false;
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 3, 8), hitMaterial);
      hit.position.y = 1;
      hit.userData.cityId = city.id;
      this.hitTargets.push(hit);
      const buildings = new THREE.Group();
      buildings.position.y = 0.07;

      const label = document.createElement("div");
      label.className = "city-label";
      label.textContent = city.name;
      label.addEventListener("click", () => onLabelTap(city.id));
      const labelObject = new CSS2DObject(label);
      labelObject.position.set(0, 1.6, 0);

      root.add(halo, plate, ring, hit, buildings, labelObject);
      this.group.add(root);
      this.markers.set(city.id, { root, plate, ring, halo, buildings, label, labelObject, population: city.population, key: "", awareness: 0 });
    }
    this.selector = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 4), new THREE.MeshStandardMaterial({ color: "#e2704f", emissive: "#e2704f", emissiveIntensity: 0.4, flatShading: true }));
    this.selector.rotation.x = Math.PI;
    this.selector.visible = false;
    this.group.add(this.selector);
  }

  sync(view: WorldView): void {
    const [cold, hot] = RAMPS[view.infoView];
    const coldColor = new THREE.Color(cold), hotColor = new THREE.Color(hot);
    for (const c of view.cities) {
      const m = this.markers.get(c.id);
      if (!m) continue;
      m.plate.material.color.copy(coldColor).lerp(hotColor, c.heat);
      m.halo.visible = view.infoView !== "default";
      m.halo.material.color.copy(m.plate.material.color);
      m.awareness = c.awareness;
      const key = buildingsKey(c);
      if (key !== m.key) { this.rebuildBuildings(m, c); m.key = key; }
      m.label.classList.toggle("owned", c.formats.length > 0);
      m.label.classList.toggle("selected", view.selected === c.id);
      m.label.dataset.count = c.formats.length ? String(c.formats.length) : "";
    }
    this.selected = view.selected;
    const sel = view.selected ? this.markers.get(view.selected) : undefined;
    this.selector.visible = !!sel;
    if (sel) this.selector.position.copy(sel.root.position);
  }

  /** Per-frame animation: awareness pulse, selector bob, night windows, label density. */
  frame(time: number, night: number, cameraDistance: number): void {
    for (const m of this.markers.values()) {
      const pulse = 1 + 0.06 * Math.sin(time * 2 + m.population);
      m.ring.scale.setScalar(pulse * (1 + m.awareness * 0.6));
      m.ring.material.opacity = m.awareness > 0.02 ? 0.15 + m.awareness * 0.45 : 0;
      const owned = m.key !== "";
      const show = owned || m.population >= (cameraDistance > 90 ? 900 : cameraDistance > 55 ? 300 : 0) || this.selected !== undefined && m === this.markers.get(this.selected);
      m.labelObject.visible = show;
    }
    for (const mat of this.formatMaterials.values()) mat.emissiveIntensity = night * 0.35;
    this.walls.emissiveIntensity = night * 0.6;
    if (this.selector.visible) this.selector.position.y = LAND_HEIGHT + 3.2 + Math.sin(time * 3) * 0.25;
    this.selector.rotation.y = time;
  }

  positionOf(id: CityId): THREE.Vector3 | undefined {
    return this.markers.get(id)?.root.position.clone();
  }

  private rebuildBuildings(m: Marker, c: CityView): void {
    m.buildings.clear();
    c.formats.slice(0, 14).forEach((format, i) => {
      const roofMaterial = this.formatMaterials.get(format);
      if (!roofMaterial) return;
      const h = BUILDING_HEIGHT[format] * (1 + 0.15 * Math.floor(i / 5));
      const w = format === "fine" ? 0.62 : 0.5;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.85), this.walls);
      body.position.y = h / 2;
      body.castShadow = body.receiveShadow = true;
      // Towers get a flat coloured cap; everything else a little pitched roof.
      const tall = format === "fine" || format === "diner";
      const roof = tall
        ? new THREE.Mesh(new THREE.BoxGeometry(w * 1.1, 0.12, w * 0.95), roofMaterial)
        : new THREE.Mesh(new THREE.ConeGeometry(w * 0.82, w * 0.55, 4), roofMaterial);
      roof.position.y = tall ? h + 0.06 : h + w * 0.27;
      if (!tall) roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.04, 0.14), roofMaterial);
      awning.position.set(0, Math.min(h * 0.45, 0.35), w * 0.48);
      const house = new THREE.Group();
      house.add(body, roof, awning);
      const angle = i * 2.4, dist = i === 0 ? 0 : 0.45 + 0.22 * Math.sqrt(i);
      house.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
      house.rotation.y = -angle;
      house.scale.setScalar(0.01);
      house.userData.grow = 0;
      m.buildings.add(house);
    });
  }

  /** Eases newly placed buildings up from the ground. */
  growBuildings(dt: number): void {
    for (const m of this.markers.values()) {
      for (const t of m.buildings.children) {
        const g = Math.min(1, (t.userData.grow as number) + dt * 2.5);
        t.userData.grow = g;
        t.scale.setScalar(0.01 + 0.99 * (1 - (1 - g) ** 3));
      }
    }
  }
}
