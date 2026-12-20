import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { FORMATS, type FormatId } from "@/features/game-data";
import type { Branch } from "@/features/simulation";
import { floorPlan, type FloorPlan, type Spot } from "../domain/floor-plan";
import { createRoom, createSign, type RoomStyle } from "../models/building";
import { createChandelier, createPlant, createStool, createTable } from "../models/furniture";
import { createDock, createOrderCounter, createPass, createStation, createTuroTuro } from "../models/kitchen";
import { mat, sphere } from "../models/kit";
import { createPerson, createTray, sit } from "../models/people";
import { createScooter } from "../models/vehicles";

const ROOM_STYLES: Readonly<Record<FormatId, RoomStyle>> = {
  eatery: { floorA: "#e9dcc0", floorB: "#d9c39c", wall: "#f6e7c4", trim: "#5aa9d6", awning: "#d9533f" },
  kiosk: { floorA: "#f1ece2", floorB: "#e3dccd", wall: "#fbf3e2", trim: "#ff9f6b", awning: "#ff9f6b" },
  diner: { floorA: "#f4efe6", floorB: "#3b3f46", wall: "#e8f1ee", trim: "#38a89a", awning: "#38a89a" },
  cloud: { floorA: "#dfe3e6", floorB: "#cdd3d8", wall: "#eef1f3", trim: "#6f86c9", awning: "#9fb7ff" },
  fine: { floorA: "#7a5135", floorB: "#6a4630", wall: "#f3e6d4", trim: "#8f3b4b", awning: "#8f3b4b" },
};

const MAX_CREW = 8;
const QUEUE_SLOTS = 8;
const DIRT_SPOTS = 14;
const SERVER_CYCLE = 5;

const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const ease = (t: number) => t * t * (3 - 2 * t);

interface TableActors { readonly spot: FloorPlan["tables"][number]; readonly diners: THREE.Group[]; readonly plates: THREE.Object3D[]; readonly filled: number }
interface Live { occupancy: number; waiting: number; cleanliness: number; busy: number }

/**
 * A small 3D cutaway of one branch: room, furniture, kitchen and animated people.
 * Owns its own canvas so the HUD can move it between panel re-renders without losing the WebGL context.
 */
export class BranchDiorama {
  readonly element: HTMLDivElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  private readonly controls: OrbitControls;
  private readonly sun = new THREE.DirectionalLight("#fff1d6", 2.2);
  private readonly room = new THREE.Group();
  private readonly crew = new THREE.Group();
  private readonly resizeObserver: ResizeObserver;
  private layoutKey = "";
  private crewKey = "";
  private plan?: FloorPlan;
  private tables: TableActors[] = [];
  private cooks: THREE.Group[] = [];
  private servers: Array<{ person: THREE.Group; tray: THREE.Group }> = [];
  private cleaners: THREE.Group[] = [];
  private queue: THREE.Group[] = [];
  private scooters: THREE.Group[] = [];
  private steam: Array<{ mesh: THREE.Mesh; origin: THREE.Vector3; phase: number }> = [];
  private dirt: THREE.Mesh[] = [];
  private live: Live = { occupancy: 0, waiting: 0, cleanliness: 1, busy: 0 };
  private active = false;

  constructor() {
    this.element = document.createElement("div");
    this.element.className = "diorama";
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setClearColor("#f3ecdc");
    this.renderer.domElement.setAttribute("aria-label", "3D view of the restaurant floor. Drag to turn, pinch or scroll to zoom.");
    this.renderer.domElement.setAttribute("role", "img");
    this.element.append(this.renderer.domElement);

    this.scene.add(new THREE.HemisphereLight("#fff6e0", "#b8a888", 1.5), this.sun, this.sun.target, this.room, this.crew);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.0005;

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, { enablePan: false, enableDamping: true, dampingFactor: 0.1, minPolarAngle: 0.35, maxPolarAngle: 1.2, rotateSpeed: 0.7 });
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.element);
  }

  /** Points the diorama at a branch. Rebuilds only what changed. */
  show(b: Branch, brand: string): void {
    const f = FORMATS[b.format];
    const seats = f.layout === "seated" ? f.seats + f.seatsPerLevel * (b.seatLevel - 1) : 0;
    const layoutKey = `${b.id}|${b.format}|${seats}|${b.kitchenLevel}|${brand}`;
    if (layoutKey !== this.layoutKey) {
      this.layoutKey = layoutKey;
      this.crewKey = "";
      this.buildRoom(b.format, seats, b.kitchenLevel, brand);
    }
    const crewKey = `${layoutKey}|${b.cooks}|${b.servers}|${b.cleaners}`;
    if (crewKey !== this.crewKey) {
      this.crewKey = crewKey;
      this.buildCrew(b);
    }
    const y = b.yesterday;
    this.live = {
      occupancy: y ? Math.min(1, y.served / Math.max(1, y.seatCapacity)) : 0.3,
      waiting: y && y.demand > y.served ? Math.min(1, (y.demand - y.served) / Math.max(1, y.demand)) : 0,
      cleanliness: b.cleanliness,
      busy: y ? Math.min(1, y.served / Math.max(1, Math.min(y.cookCapacity, y.serverCapacity))) : 0.3,
    };
  }

  setActive(active: boolean): void { this.active = active; }

  frame(timeMs: number): void {
    if (!this.active || !this.plan || !this.element.isConnected) return;
    const t = timeMs / 1000;
    this.animateDiners(t);
    this.animateServers(t);
    this.animateCooks(t);
    this.animateCleaners(t);
    this.animateQueue(t);
    this.animateScooters(t);
    this.animateSteam(t);
    this.dirt.forEach((d, i) => { d.visible = i < Math.round(Math.max(0, 0.85 - this.live.cleanliness) * DIRT_SPOTS * 1.4); });
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  // ---------- building ----------

  private buildRoom(format: FormatId, seats: number, kitchenLevel: number, brand: string): void {
    this.room.clear();
    const plan = floorPlan(format, seats, kitchenLevel);
    this.plan = plan;
    const { width, depth } = plan;
    const style = ROOM_STYLES[format];
    this.room.add(createRoom(width, depth, style));

    plan.stations.forEach((s, i) => {
      const st = createStation(i);
      st.position.set(s.x, 0, s.z - 0.2);
      this.room.add(st);
    });
    if (format !== "cloud") {
      const pass = createPass(Math.min(2.4, width * 0.4));
      pass.position.set(plan.pass.x, 0, plan.pass.z - 0.2);
      this.room.add(pass);
    }

    this.tables = plan.tables.map((spot, i) => {
      const { group, plates } = createTable(spot, i);
      this.room.add(group);
      const diners = spot.seats.map((s, k) => {
        const p = sit(createPerson("diner", i * 7 + k));
        p.position.set(s.x, 0, s.z);
        p.rotation.y = s.facing;
        p.scale.setScalar(0.001);
        this.room.add(p);
        return p;
      });
      return { spot, diners, plates, filled: Math.min(spot.seats.length, 2 + Math.floor(hash(i, 99) * 3)) };
    });

    if (plan.counter) {
      const c = format === "eatery" ? createTuroTuro(plan.counter.length) : createOrderCounter(plan.counter.length);
      c.position.set(plan.counter.x, 0, plan.counter.z);
      this.room.add(c);
      if (format === "kiosk") for (let i = 0; i < 4; i++) {
        const stool = createStool();
        stool.position.set(-plan.counter.length / 2 + 0.6 + i * 0.7, 0, plan.counter.z + 0.6);
        this.room.add(stool);
      }
    }
    if (plan.dock) {
      const d = createDock();
      d.position.set(plan.dock.x, 0, plan.dock.z);
      this.room.add(d);
    }
    if (format === "fine") for (const tbl of plan.tables.slice(0, 4)) {
      const ch = createChandelier();
      ch.position.set(tbl.x, 2.6, tbl.z);
      this.room.add(ch);
    }
    for (const [x, z, s] of [[-width / 2 + 0.4, depth / 2 - 0.4, 1.1], [width / 2 + 0.5, depth / 2 + 0.9, 1.4], [-width / 2 - 0.5, depth / 2 + 0.9, 1.2]] as const) {
      const p = createPlant(s);
      p.position.set(x, 0, z);
      this.room.add(p);
    }
    const sign = createSign(brand, width, style.trim);
    sign.position.set(0, 2.75, -depth / 2 - 0.1);
    this.room.add(sign);

    this.dirt = Array.from({ length: DIRT_SPOTS }, (_, i) => {
      const d = new THREE.Mesh(new THREE.CircleGeometry(0.12 + hash(i, 4) * 0.12, 7), mat("#6b5233", { opacity: 0.75 }));
      d.rotation.x = -Math.PI / 2;
      d.position.set((hash(i, 1) - 0.5) * (width - 1), 0.012, -depth / 2 + 2 + hash(i, 2) * (depth - 2.6));
      d.visible = false;
      this.room.add(d);
      return d;
    });

    this.steam = plan.stations.flatMap((s, i) => Array.from({ length: 3 }, (_, k) => {
      const mesh = new THREE.Mesh(sphere(0.07, 6), mat("#ffffff", { opacity: 0.55 }));
      this.room.add(mesh);
      return { mesh, origin: new THREE.Vector3(s.x - 0.2, 1.2, s.z - 0.2), phase: (k / 3) + i * 0.17 };
    }));

    this.frameCamera(width, depth);
  }

  private buildCrew(b: Branch): void {
    const plan = this.plan;
    if (!plan) return;
    this.crew.clear();
    const delivery = FORMATS[b.format].layout === "counter" && b.format === "cloud";
    this.cooks = Array.from({ length: Math.min(MAX_CREW, b.cooks) }, (_, i) => this.addToCrew(createPerson("cook", 40 + i)));
    this.servers = Array.from({ length: Math.min(MAX_CREW, b.servers) }, (_, i) => {
      const person = this.addToCrew(createPerson("server", 60 + i));
      const tray = createTray();
      tray.position.set(0.18, 0.78, 0.2);
      person.add(tray);
      return { person, tray };
    });
    this.cleaners = Array.from({ length: Math.min(MAX_CREW, b.cleaners) }, (_, i) => this.addToCrew(createPerson("cleaner", 80 + i)));
    this.queue = Array.from({ length: delivery ? 0 : QUEUE_SLOTS }, (_, i) => this.addToCrew(createPerson("diner", 100 + i)));
    this.scooters = Array.from({ length: delivery ? 3 : 0 }, (_, i) => {
      const s = createScooter(i);
      this.crew.add(s);
      return s;
    });
  }

  private addToCrew(p: THREE.Group): THREE.Group {
    this.crew.add(p);
    return p;
  }

  private frameCamera(width: number, depth: number): void {
    const size = Math.max(width, depth);
    this.controls.target.set(0, 0.6, 0.5);
    this.camera.position.set(size * 0.85, size * 1.15, size * 1.3);
    this.controls.minDistance = size * 0.6;
    this.controls.maxDistance = size * 2.2;
    const half = size * 0.9;
    Object.assign(this.sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 0.5, far: size * 5 });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.position.set(size * 0.6, size * 1.6, size * 0.9);
  }

  // ---------- animation ----------

  private isTableOccupied(i: number, t: number): boolean {
    return hash(i, Math.floor(t / 7 + i * 0.31)) < this.live.occupancy;
  }

  private animateDiners(t: number): void {
    this.tables.forEach((table, i) => {
      const occupied = this.isTableOccupied(i, t);
      table.diners.forEach((d, k) => {
        const target = occupied && k < table.filled ? 1 : 0.001;
        const s = THREE.MathUtils.lerp(d.scale.x, target, 0.12);
        d.scale.setScalar(s);
        d.visible = s > 0.02;
        const head = d.userData.head as THREE.Object3D | undefined;
        if (head) head.position.y = 0.92 + Math.max(0, Math.sin(t * 5 + i + k * 1.7)) * 0.035;
        const plate = table.plates[k];
        if (plate) plate.visible = s > 0.6;
      });
    });
  }

  private animateServers(t: number): void {
    const plan = this.plan;
    if (!plan) return;
    const occupied = this.tables.map((_, i) => i).filter((i) => this.isTableOccupied(i, t));
    this.servers.forEach(({ person, tray }, k) => {
      const cycle = t / SERVER_CYCLE + k * 0.37;
      const phase = cycle % 1;
      const pool = occupied.length ? occupied : this.tables.map((_, i) => i);
      const tableIndex = pool[Math.floor(hash(k, Math.floor(cycle)) * pool.length)];
      const table = tableIndex === undefined ? undefined : this.tables[tableIndex]?.spot;
      const home: Spot = { x: plan.pass.x + (k - this.servers.length / 2) * 0.45, z: plan.pass.z + 0.45 };
      const goal: Spot = table ? { x: table.x + 0.75, z: table.z } : plan.entrance;
      let x: number, z: number, carrying: boolean;
      if (phase < 0.4) { const e = ease(phase / 0.4); x = home.x + (goal.x - home.x) * e; z = home.z + (goal.z - home.z) * e; carrying = true; }
      else if (phase < 0.5) { x = goal.x; z = goal.z; carrying = false; }
      else if (phase < 0.9) { const e = ease((phase - 0.5) / 0.4); x = goal.x + (home.x - goal.x) * e; z = goal.z + (home.z - goal.z) * e; carrying = false; }
      else { x = home.x; z = home.z; carrying = true; }
      const dx = x - person.position.x, dz = z - person.position.z;
      const moving = Math.hypot(dx, dz) > 0.002;
      if (moving) person.rotation.y = Math.atan2(dx, dz);
      person.position.set(x, moving ? Math.abs(Math.sin(t * 14 + k)) * 0.05 : 0, z);
      tray.visible = carrying;
    });
  }

  private animateCooks(t: number): void {
    const plan = this.plan;
    if (!plan) return;
    const pace = 0.6 + this.live.busy * 1.6;
    this.cooks.forEach((c, k) => {
      const station = plan.stations[(k + Math.floor(t / 6 + k)) % plan.stations.length] ?? plan.pass;
      const tx = station.x + Math.sin(t * pace + k) * 0.18, tz = station.z + 0.35;
      c.position.x = THREE.MathUtils.lerp(c.position.x || tx, tx, 0.08);
      c.position.z = tz;
      c.position.y = Math.abs(Math.sin(t * pace * 3 + k)) * 0.03;
      c.rotation.y = Math.PI;
    });
  }

  private animateCleaners(t: number): void {
    const plan = this.plan;
    if (!plan) return;
    this.cleaners.forEach((c, k) => {
      const step = Math.floor(t / 4 + k * 0.5);
      const tx = (hash(k, step) - 0.5) * (plan.width - 1.4), tz = -plan.depth / 2 + 2.2 + hash(k + 9, step) * (plan.depth - 3);
      const dx = tx - c.position.x, dz = tz - c.position.z;
      c.position.x += dx * 0.02;
      c.position.z += dz * 0.02;
      if (Math.hypot(dx, dz) > 0.05) c.rotation.y = Math.atan2(dx, dz);
      const mop = c.userData.mop as THREE.Object3D | undefined;
      if (mop) mop.rotation.y = Math.sin(t * 5 + k) * 0.6;
    });
  }

  private animateQueue(t: number): void {
    const plan = this.plan;
    if (!plan) return;
    const shown = Math.round(this.live.waiting * QUEUE_SLOTS);
    this.queue.forEach((p, i) => {
      const spot = plan.queue[i];
      if (!spot) return;
      const target = i < shown ? 1 : 0.001;
      const s = THREE.MathUtils.lerp(p.scale.x, target, 0.1);
      p.scale.setScalar(s);
      p.visible = s > 0.02;
      p.position.set(spot.x, Math.abs(Math.sin(t * 2 + i)) * 0.02, spot.z);
      p.rotation.y = Math.PI + Math.sin(t * 0.7 + i) * 0.4;
    });
  }

  private animateScooters(t: number): void {
    const plan = this.plan;
    if (!plan?.dock) return;
    const span = plan.width + 6, streetZ = plan.depth / 2 + 0.9;
    this.scooters.forEach((s, i) => {
      const active = i < Math.max(1, Math.round(this.live.occupancy * 3));
      s.visible = active;
      const phase = ((t / 9 + i / 3) % 1);
      // Ride in, pause at the dock, ride off.
      const x = phase < 0.4 ? -span / 2 + (span / 2) * ease(phase / 0.4) : phase < 0.6 ? 0 : (span / 2) * ease((phase - 0.6) / 0.4);
      s.position.set(x + (i - 1) * 0.3, 0, phase >= 0.4 && phase < 0.6 ? streetZ - 0.2 : streetZ + i * 0.25);
      s.rotation.y = 0;
    });
  }

  private animateSteam(t: number): void {
    for (const p of this.steam) {
      const k = (t * 0.6 + p.phase) % 1;
      p.mesh.position.set(p.origin.x + Math.sin(t * 2 + p.phase * 9) * 0.05, p.origin.y + k * 0.8, p.origin.z);
      p.mesh.scale.setScalar(0.6 + k * 1.4);
      p.mesh.visible = k < 0.9;
    }
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.element;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}

