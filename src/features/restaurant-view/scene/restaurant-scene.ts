import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import type { DecorId, GameState, RequestKind, StageLevel } from "@/features/restaurant";
import { peso } from "@/lib/format";
import type { Rng } from "@/lib/rng";
import { layoutFor, seatsFor, type Layout } from "../domain/layout";
import { createRoom, createSign, createStall, type RoomStyle } from "../models/building";
import { createDecor } from "../models/decor";
import { createProp } from "../models/carinderia";
import { getDish } from "@/features/game-data";
import { createTable } from "../models/furniture";
import { createHood, createKitchenProp, createKitchenWall, createPass, createStation, createTuroTuro } from "../models/kitchen";
import { box, mat, sphere } from "../models/kit";
import { createPerson, createTray } from "../models/people";
import { CustomerFlow, type CrowdPlan, type HostEvent, type Payment } from "./customers";
import type { HostStats } from "../domain/host-stand";

const ROOM_STYLES: Readonly<Record<1 | 2 | 3, RoomStyle>> = {
  1: { floorA: "#e9dcc0", floorB: "#d9c39c", wall: "#f6e7c4", trim: "#5aa9d6", awning: "#d9533f" },
  2: { floorA: "#f4efe6", floorB: "#e3d3b5", wall: "#f3e6d4", trim: "#38a89a", awning: "#38a89a" },
  3: { floorA: "#f4efe6", floorB: "#3b3f46", wall: "#e8f1ee", trim: "#8f3b4b", awning: "#8f3b4b" },
};
const DIRT_SPOTS = 14;
const SERVER_TRIP = 4;
const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const ease = (t: number) => t * t * (3 - 2 * t);
const wrap = (el: HTMLElement): HTMLElement => { const w = document.createElement("div"); w.append(el); return w; };

export interface RestaurantSceneHandlers {
  /** A customer just paid. Called during `frame`. */
  readonly onPaid: (amount: number, inspector: boolean) => void;
  /** Something happened at the host stand (a party picked, seated, a table cleared). */
  readonly onHost: (event: HostEvent) => void;
}

/**
 * The game's main screen: your restaurant in 3D, rebuilt piece by piece as you buy things,
 * with customers, staff, steam and dirt brought to life from the day's numbers.
 */
export class RestaurantScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly labels = new CSS2DRenderer();
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
  private readonly controls: OrbitControls;
  private readonly sun = new THREE.DirectionalLight("#fff1d6", 2.3);
  private readonly hemi = new THREE.HemisphereLight("#fff6e0", "#b8a888", 1.4);
  private readonly roomGroup = new THREE.Group();
  private readonly furniture = new THREE.Group();
  private readonly decorGroup = new THREE.Group();
  private readonly staff = new THREE.Group();
  private readonly crowd = new THREE.Group();
  private readonly flow: CustomerFlow;
  private readonly bubbleAnchor = new THREE.Object3D();
  private readonly resizeObserver: ResizeObserver;
  private layout?: Layout;
  private keys = { room: "", tables: "", decor: "", staff: "" };
  private seats: ReturnType<typeof seatsFor> = [];
  private built = { tables: 0, stoves: 0 };
  private cooks: THREE.Group[] = [];
  private servers: Array<{ person: THREE.Group; tray: THREE.Group }> = [];
  private cleaners: THREE.Group[] = [];
  private steam: Array<{ mesh: THREE.Mesh; origin: THREE.Vector3; phase: number }> = [];
  private dirt: THREE.Mesh[] = [];
  private readonly requests = new Map<number, CSS2DObject>();
  private kitchenDoor?: THREE.Object3D;
  /** Which stoves have a cook today (chefs on a day off leave theirs empty). */
  private cooksIn: boolean[] = [];
  private offToday: ReadonlyArray<number> = [];
  private fans: THREE.Group[] = [];
  private pixelArt = true;
  private fish?: THREE.Object3D;
  private cleanliness = 1;
  private busy = 0.3;
  private flight?: { fromT: THREE.Vector3; toT: THREE.Vector3; fromP: THREE.Vector3; toP: THREE.Vector3; t: number };
  private lastMs = 0;
  private clock = 0;
  private active = true;

  constructor(container: HTMLElement, rng: Rng, private readonly handlers: RestaurantSceneHandlers) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.domElement.className = "world-canvas";
    this.renderer.domElement.setAttribute("aria-label", "Your restaurant in 3D. Drag to turn, pinch or scroll to zoom.");
    this.labels.domElement.className = "world-labels";
    container.append(this.renderer.domElement, this.labels.domElement);

    this.scene.background = new THREE.Color("#e9e2cf");
    this.scene.fog = new THREE.Fog("#e9e2cf", 40, 90);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0005;
    const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 48), mat("#a9c97f"));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.12;
    ground.receiveShadow = true;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(120, 3.2), mat("#8e8a84"));
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, -0.1, 0);
    road.receiveShadow = true;
    this.scene.add(this.hemi, this.sun, this.sun.target, ground, road, this.roomGroup, this.furniture, this.decorGroup, this.staff, this.crowd, this.bubbleAnchor);
    this.road = road;

    this.flow = new CustomerFlow(this.crowd, rng, (e) => this.handlers.onHost(e));
    this.scene.add(this.rain);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, { enablePan: false, enableDamping: true, dampingFactor: 0.08, minPolarAngle: 0.3, maxPolarAngle: 1.25, rotateSpeed: 0.6 });
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
    this.controls.addEventListener("start", () => { this.flight = undefined; });

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }

  private readonly road: THREE.Mesh;
  /** Typhoon rain: streaks that fall and wrap around. */
  private readonly rain = (() => {
    const n = 900, pos = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const x = (Math.random() - 0.5) * 30, y = Math.random() * 12, z = (Math.random() - 0.5) * 30;
      pos.set([x, y, z, x - 0.08, y - 0.45, z], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: "#9fc3d6", transparent: true, opacity: 0.55 }));
    lines.visible = false;
    return lines;
  })();

  /** Brings the 3D restaurant in line with the game state. Rebuilds only what changed. */
  /** `offToday`: chefs not in the kitchen right now (defaults to whoever is booked off). */
  sync(s: GameState, offToday: ReadonlyArray<number> = s.chefs.filter((c) => c.off).map((c) => c.id)): void {
    this.offToday = offToday;
    const roomKey = `${s.stage}|${s.brand}|${s.decor.includes("signboard")}|${s.dishes.join(",")}`;
    const sameRoom = roomKey === this.keys.room;
    if (!sameRoom) {
      const firstBuild = this.keys.room === "";
      this.keys = { room: roomKey, tables: "", decor: "", staff: "" };
      this.buildRoom(s.stage, s.brand, s.decor.includes("signboard"), s.dishes.map((id) => ({ name: getDish(id).name, price: getDish(id).price })));
      this.frameCamera(!firstBuild);
    }
    const layout = this.layout;
    if (!layout) return;
    const tablesKey = `${s.tables}|${s.stoves}`;
    if (tablesKey !== this.keys.tables) { this.keys.tables = tablesKey; this.buildFurniture(layout, s.tables, s.stoves, sameRoom); }
    const decorKey = s.decor.join(",");
    if (decorKey !== this.keys.decor) { this.keys.decor = decorKey; this.buildDecor(layout, s.decor); }
    const staffKey = `${s.stoves}|${s.servers}|${s.cleaners}|${s.headChef}|${this.offToday.join(",")}`;
    if (staffKey !== this.keys.staff) { this.keys.staff = staffKey; this.buildStaff(s); }
    this.cleanliness = s.cleanliness;
  }

  startDay(plan: CrowdPlan, busy: number, rain = false): void {
    this.busy = busy;
    this.flow.startDay(plan);
    this.rain.visible = rain;
  }

  /** Who seated and cleared today: you or your staff. */
  get hostStats(): HostStats { return this.flow.hostStats; }

  /** Everyone still eating pays up. Returns what they paid. */
  closeUp(): number { return this.flow.closeUp(); }

  /** Pins an HTML element (the problem bubble) above the restaurant, or removes it. */
  setBubble(el: HTMLElement | undefined): void {
    this.bubbleAnchor.clear();
    // CSS2DRenderer positions its element with an inline transform, so animated content needs a wrapper.
    if (el) this.bubbleAnchor.add(new CSS2DObject(wrap(el)));
  }

  /**
   * Pins a tappable request where it's happening: complaints and tips over a diner, spills on the floor,
   * order-ups at the kitchen window, fires on a stove, VIPs at the door.
   */
  addRequest(id: number, kind: RequestKind, el: HTMLElement): void {
    const l = this.layout;
    if (!l) return;
    const at = this.requestSpot(kind, id, l);
    const obj = new CSS2DObject(wrap(el));
    obj.position.copy(at);
    this.scene.add(obj);
    this.requests.set(id, obj);
  }

  removeRequest(id: number): void {
    const obj = this.requests.get(id);
    if (!obj) return;
    obj.removeFromParent();
    obj.element.remove();
    this.requests.delete(id);
  }

  clearRequests(): void { for (const id of [...this.requests.keys()]) this.removeRequest(id); }

  private requestSpot(kind: RequestKind, id: number, l: Layout): THREE.Vector3 {
    const busy = this.flow.busySeats;
    const seat = this.seats[busy.length ? busy[Math.floor(hash(id, 9) * busy.length)] ?? 0 : Math.floor(hash(id, 3) * this.seats.length)];
    switch (kind) {
      case "complaint": case "tip": return new THREE.Vector3(seat?.x ?? 0, 2.1, seat?.z ?? 0);
      case "spill": return new THREE.Vector3((hash(id, 5) - 0.5) * (l.width - 2), 1.2, (l.kitchenWall?.z ?? -1) + 1.5 + hash(id, 6) * (l.depth / 2 - 1));
      case "order-up": return new THREE.Vector3(l.pass.x, 2.2, l.pass.z);
      case "fire": {
        const stove = l.stoveSlots[Math.floor(hash(id, 7) * Math.max(1, this.built.stoves))] ?? l.stoveSlots[0];
        return new THREE.Vector3(stove?.x ?? 0, 2.3, stove?.z ?? 0);
      }
      case "vip": return new THREE.Vector3(l.door.x, 2.3, l.door.z + 0.3);
    }
  }

  /** Chunky pixel-art look on or off. */
  setPixelArt(on: boolean): void {
    if (on === this.pixelArt) return;
    this.pixelArt = on;
    this.resize();
  }

  /** Hides the restaurant while the map is shown; customers keep moving but nothing is drawn. */
  setActive(active: boolean): void {
    this.active = active;
    this.renderer.domElement.hidden = !active;
    this.labels.domElement.hidden = !active;
    if (active) this.resize();
  }

  /** `gameDt` is game seconds since the last frame (0 while paused). `dayProgress` tints the light. */
  frame(timeMs: number, gameDt: number, dayProgress: number): void {
    const dt = Math.min(0.1, (timeMs - (this.lastMs || timeMs)) / 1000);
    this.lastMs = timeMs;
    this.clock += gameDt;
    const payments: Payment[] = [];
    this.flow.update(gameDt, payments);
    for (const p of payments) { this.popMoney(p); this.handlers.onPaid(p.amount, p.inspector); }
    this.animateStaff(this.clock);
    this.animateSteam(timeMs / 1000);
    this.dirt.forEach((d, i) => { d.visible = i < Math.round(Math.max(0, 0.85 - this.cleanliness) * DIRT_SPOTS * 1.3); });
    // The kitchen door swings as servers go in and out.
    if (this.kitchenDoor) this.kitchenDoor.rotation.y = -0.15 - Math.abs(Math.sin(this.clock * (0.6 + this.busy))) * 0.9;
    for (const f of this.fans) {
      const blades = f.userData.blades as THREE.Object3D | undefined, head = f.userData.head as THREE.Object3D | undefined;
      if (blades) blades.rotation.z += dt * 14;
      if (head) head.rotation.y = Math.sin(timeMs / 2200) * 0.7;
    }
    if (this.fish) this.fish.position.x = Math.sin(timeMs / 1500) * 0.25;
    if (this.rain.visible) this.rain.position.y = -((timeMs / 1000) * 14 % 12);
    this.updateLight(dayProgress);
    if (this.rain.visible) { this.sun.intensity *= 0.45; this.hemi.intensity *= 0.7; }
    if (!this.active) return;
    this.updateFlight(dt);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
  }

  // ---------- building ----------

  private buildRoom(stage: StageLevel, brand: string, hasSign: boolean, menu: ReadonlyArray<{ name: string; price: number }>): void {
    const layout = layoutFor(stage);
    this.layout = layout;
    this.roomGroup.clear();
    this.road.position.z = layout.depth / 2 + 1.4;
    this.roomGroup.add(stage === 0 ? createStall(layout.width, layout.depth) : createRoom(layout.width, layout.depth, ROOM_STYLES[stage]));
    this.kitchenDoor = undefined;
    if (layout.kitchenWall) {
      const w = layout.kitchenWall, back = -layout.depth / 2;
      const wall = createKitchenWall(layout.width, w, stage === 0 ? "#5aa9d6" : ROOM_STYLES[stage].trim);
      wall.position.z = w.z;
      this.roomGroup.add(wall);
      this.kitchenDoor = wall.userData.door as THREE.Object3D | undefined;
      // Grey kitchen tiles, so back-of-house reads as a different room.
      const floor = new THREE.Mesh(box(layout.width - 0.2, 0.02, w.z - back - 0.1), mat("#cfd6d6", { rough: 0.6 }));
      floor.position.set(0, 0.035, (back + w.z) / 2);
      floor.receiveShadow = true;
      this.roomGroup.add(floor);
      for (const p of layout.kitchenProps) {
        const g = createKitchenProp(p.kind);
        g.position.set(p.x, 0, p.z);
        this.roomGroup.add(g);
      }
    } else if (stage >= 1) {
      const pass = createPass(Math.min(2.4, layout.width * 0.35));
      pass.position.set(layout.pass.x, 0, layout.pass.z);
      this.roomGroup.add(pass);
    }
    if (stage === 1) {
      const turo = createTuroTuro(2.2);
      turo.position.set(-layout.width / 2 + 1.4, 0, layout.depth / 2 - 0.6);
      this.roomGroup.add(turo);
    }
    if (hasSign) {
      const sign = createSign(brand, layout.width, stage === 0 ? "#2f6f99" : ROOM_STYLES[stage].trim);
      sign.position.set(0, stage === 0 ? 2.75 : 2.75, stage === 0 ? -layout.depth / 2 + 2.3 : -layout.depth / 2 - 0.1);
      this.roomGroup.add(sign);
    }
    this.fans = [];
    for (const p of layout.props) {
      const g = createProp(p.kind, menu);
      g.position.set(p.x, g.position.y, p.z);
      g.rotation.y = p.rot ?? 0;
      this.roomGroup.add(g);
      if (p.kind === "fan") this.fans.push(g);
    }
    this.dirt = Array.from({ length: DIRT_SPOTS }, (_, i) => {
      const d = new THREE.Mesh(new THREE.CircleGeometry(0.12 + hash(i, 4) * 0.12, 7), mat("#6b5233", { opacity: 0.75 }));
      d.rotation.x = -Math.PI / 2;
      d.position.set((hash(i, 1) - 0.5) * (layout.width - 1), 0.03, -layout.depth / 2 + 2.2 + hash(i, 2) * (layout.depth - 2.8));
      d.visible = false;
      this.roomGroup.add(d);
      return d;
    });
    this.bubbleAnchor.position.set(0, 3.6, 0);
  }

  private buildFurniture(layout: Layout, tables: number, stoves: number, sameRoom: boolean): void {
    this.furniture.clear();
    const seats = seatsFor(layout, tables);
    this.seats = seats;
    // Pieces bought just now pop in; the rest are rebuilt in place.
    const fresh = (kind: "tables" | "stoves", i: number, g: THREE.Object3D) => {
      if (sameRoom && i >= this.built[kind]) { g.scale.setScalar(0.01); g.userData.grow = 0; }
    };
    const plates: Array<THREE.Object3D | undefined> = [];
    layout.tableSlots.slice(0, tables).forEach((slot, i) => {
      const mine = seats.filter((s) => s.table === i);
      const t = createTable(layout.tableKind, slot, mine, i);
      plates.push(...t.plates);
      fresh("tables", i, t.group);
      this.furniture.add(t.group);
    });
    this.steam = [];
    layout.stoveSlots.slice(0, stoves).forEach((slot, i) => {
      const st = createStation(i);
      st.position.set(slot.x, 0, slot.z);
      fresh("stoves", i, st);
      this.furniture.add(st);
      if (layout.kitchenWall) {
        const hood = createHood();
        hood.position.set(slot.x, 0, slot.z);
        this.furniture.add(hood);
      }
      for (let k = 0; k < 3; k++) {
        const mesh = new THREE.Mesh(sphere(0.07, 6), mat("#ffffff", { opacity: 0.55 }));
        this.furniture.add(mesh);
        this.steam.push({ mesh, origin: new THREE.Vector3(slot.x - 0.2, 1.2, slot.z), phase: k / 3 + i * 0.17 });
      }
    });
    this.built = { tables, stoves };
    this.flow.setSeats(layout, seats, plates);
  }

  private buildDecor(layout: Layout, owned: ReadonlyArray<DecorId>): void {
    this.decorGroup.clear();
    this.fish = undefined;
    for (const id of owned) {
      if (id === "signboard") continue;
      const g = createDecor(id, layout);
      const at = layout.decor[id];
      g.position.set(at.x, 0, at.z);
      this.decorGroup.add(g);
      if (id === "aquarium") this.fish = g.userData.fish as THREE.Object3D | undefined;
    }
  }

  private buildStaff(s: GameState): void {
    this.staff.clear();
    const layout = this.layout;
    if (!layout) return;
    // Stove 0 is the owner's; each other stove belongs to a chef, who may have the day off.
    this.cooksIn = Array.from({ length: s.stoves }, (_, i) => i === 0 || !this.offToday.includes(s.chefs[i - 1]?.id ?? -1));
    this.cooks = Array.from({ length: s.stoves }, (_, i) => {
      const p = this.addStaff(createPerson(i === 0 ? "owner" : "cook", 40 + i));
      p.visible = this.cooksIn[i] ?? true;
      return p;
    });
    if (s.headChef) {
      const chef = this.addStaff(createPerson("chef", 70));
      chef.position.set(layout.pass.x - 1.2, 0, layout.pass.z - 0.4);
      chef.rotation.y = Math.PI;
    }
    this.servers = Array.from({ length: Math.min(10, s.servers) }, (_, i) => {
      const person = this.addStaff(createPerson("server", 60 + i));
      const tray = createTray();
      tray.position.set(0.18, 0.78, 0.2);
      person.add(tray);
      return { person, tray };
    });
    this.cleaners = Array.from({ length: Math.min(8, s.cleaners) }, (_, i) => this.addStaff(createPerson("cleaner", 80 + i)));
  }

  private addStaff(p: THREE.Group): THREE.Group {
    this.staff.add(p);
    return p;
  }

  private frameCamera(animate: boolean): void {
    const l = this.layout;
    if (!l) return;
    // Small places get framed a bit wider so the street and passers-by stay in view.
    const size = Math.max(l.width, l.depth, 9);
    const target = new THREE.Vector3(0, 0.4, 0.9);
    // Tall phone screens need the camera further back to fit the room's width.
    const fit = this.camera.aspect < 1 ? Math.pow(1 / this.camera.aspect, 0.7) : 1;
    const position = new THREE.Vector3(size * 0.8, size * 1.05, size * 1.3).multiplyScalar(fit);
    this.controls.minDistance = size * 0.7;
    this.controls.maxDistance = size * 2.6 * fit;
    const half = size * 1.1;
    Object.assign(this.sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 0.5, far: size * 6 });
    this.sun.shadow.camera.updateProjectionMatrix();
    if (animate) this.flight = { fromT: this.controls.target.clone(), toT: target, fromP: this.camera.position.clone(), toP: position, t: 0 };
    else { this.controls.target.copy(target); this.camera.position.copy(position); }
  }

  // ---------- animation ----------

  private animateStaff(t: number): void {
    const l = this.layout;
    if (!l) return;
    const pace = 0.8 + this.busy * 1.8;
    this.cooks.forEach((c, k) => {
      const slot = l.stoveSlots[k];
      if (!slot) return;
      c.position.set(slot.x + Math.sin(t * pace + k) * 0.15, Math.abs(Math.sin(t * pace * 3 + k)) * 0.03, slot.z + 0.6);
      c.rotation.y = Math.PI;
    });
    const busySeats = this.flow.busySeats;
    const seats = this.seats;
    this.servers.forEach(({ person, tray }, k) => {
      const cycle = t / SERVER_TRIP + k * 0.37, phase = cycle % 1;
      const pick = busySeats.length ? busySeats[Math.floor(hash(k, Math.floor(cycle)) * busySeats.length)] : undefined;
      const seat = pick === undefined ? undefined : seats[pick];
      const home = { x: l.pass.x + (k - this.servers.length / 2) * 0.45, z: l.pass.z + 0.55 };
      const goal = seat ? { x: seat.x + 0.45, z: seat.z + 0.3 } : home;
      let x = home.x, z = home.z, carrying = false;
      if (phase < 0.4) { const e = ease(phase / 0.4); x += (goal.x - home.x) * e; z += (goal.z - home.z) * e; carrying = !!seat; }
      else if (phase < 0.5) { x = goal.x; z = goal.z; }
      else if (phase < 0.9) { const e = ease((phase - 0.5) / 0.4); x = goal.x + (home.x - goal.x) * e; z = goal.z + (home.z - goal.z) * e; }
      const dx = x - person.position.x, dz = z - person.position.z, moving = Math.hypot(dx, dz) > 0.002;
      if (moving) person.rotation.y = Math.atan2(dx, dz);
      person.position.set(x, moving ? Math.abs(Math.sin(t * 14 + k)) * 0.05 : 0, z);
      tray.visible = carrying;
    });
    this.cleaners.forEach((c, k) => {
      const step = Math.floor(t / 4 + k * 0.5);
      const tx = (hash(k, step) - 0.5) * (l.width - 1.4), tz = -l.depth / 2 + 2.4 + hash(k + 9, step) * (l.depth - 3.2);
      const dx = tx - c.position.x, dz = tz - c.position.z;
      c.position.x += dx * 0.03;
      c.position.z += dz * 0.03;
      if (Math.hypot(dx, dz) > 0.05) c.rotation.y = Math.atan2(dx, dz);
      const mop = c.userData.mop as THREE.Object3D | undefined;
      if (mop) mop.rotation.y = Math.sin(t * 5 + k) * 0.6;
    });
    for (const child of this.furniture.children) {
      const g = child.userData.grow as number | undefined;
      if (g === undefined || g >= 1) continue;
      const next = Math.min(1, g + 0.05);
      child.userData.grow = next;
      child.scale.setScalar(0.01 + 0.99 * (1 - (1 - next) ** 3));
    }
  }

  private animateSteam(t: number): void {
    for (const p of this.steam) {
      const k = (t * 0.6 + p.phase) % 1;
      p.mesh.position.set(p.origin.x + Math.sin(t * 2 + p.phase * 9) * 0.05, p.origin.y + k * 0.8, p.origin.z);
      p.mesh.scale.setScalar(0.6 + k * 1.4);
      p.mesh.visible = k < 0.9;
    }
  }

  private popMoney(p: Payment): void {
    const el = document.createElement("div");
    el.className = `money-pop${p.happy ? " happy" : ""}${p.inspector ? " inspector" : ""}`;
    el.textContent = p.inspector ? `The inspector is writing notes…` : `+${peso(p.amount)}`;
    const obj = new CSS2DObject(wrap(el));
    obj.position.copy(p.at).setY(1.7);
    this.scene.add(obj);
    setTimeout(() => this.scene.remove(obj), 1300);
  }

  /** Morning to evening: the sun swings and warms; lanterns matter more at dusk. */
  private updateLight(progress: number): void {
    const l = this.layout;
    const size = l ? Math.max(l.width, l.depth) : 10;
    const a = -0.9 + progress * 1.8;
    this.sun.position.set(Math.sin(a) * size * 1.6, size * (1.2 + Math.cos(a) * 0.6), size * 0.9);
    const evening = Math.max(0, progress - 0.7) / 0.3;
    this.sun.intensity = 2.4 - evening * 0.9;
    this.sun.color.set("#fff1d6").lerp(new THREE.Color("#ffb37a"), evening);
    this.hemi.intensity = 1.4 - evening * 0.4;
  }

  private updateFlight(dt: number): void {
    const f = this.flight;
    if (!f) return;
    f.t = Math.min(1, f.t + dt * 1.2);
    const k = ease(f.t);
    this.controls.target.lerpVectors(f.fromT, f.toT, k);
    this.camera.position.lerpVectors(f.fromP, f.toP, k);
    if (f.t >= 1) this.flight = undefined;
  }

  private resize(): void {
    const parent = this.renderer.domElement.parentElement;
    if (!parent) return;
    const { clientWidth: w, clientHeight: h } = parent;
    if (!w || !h) return;
    // Pixel mode draws the scene at a fraction of the screen and lets the browser scale it up without smoothing.
    this.renderer.setPixelRatio(this.pixelArt ? 1 / (w < 600 ? 2 : 3) : Math.min(window.devicePixelRatio, 2));
    this.renderer.domElement.style.imageRendering = this.pixelArt ? "pixelated" : "auto";
    this.renderer.setSize(w, h, false);
    this.labels.setSize(w, h);
    const wasPortrait = this.camera.aspect < 1;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (wasPortrait !== this.camera.aspect < 1 && this.layout) this.frameCamera(false);
  }
}
