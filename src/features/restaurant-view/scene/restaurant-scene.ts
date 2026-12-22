import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import {
  CELL, dateOf, floorFor, floorSpots, footprint, gridSize, isOpenTile, pieceName, placedPieces, spotOf, tileAt,
  type Cell, type DecorId, type FloorPlan, type FloorSpots, type GameState, type Piece, type RequestKind, type StageLevel,
} from "@/features/restaurant";
import { peso } from "@/lib/format";
import type { QualityLevel } from "@/lib/graphics-settings";
import { QUALITY } from "../domain/quality";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Rng } from "@/lib/rng";
import { ROAD_OFFSET, ROAD_WIDTH, layoutFor, seatsFor, type Layout } from "../domain/layout";
import { createRoom, createSign, createStall, type RoomStyle } from "../models/building";
import { createDecor } from "../models/decor";
import { createProp, createReception, createRiceStation, type MenuItem } from "../models/carinderia";
import { Street } from "./street";
import { Walker } from "./walker";
import { getDish } from "@/features/game-data";
import { createTable } from "../models/furniture";
import { createHood, createKitchenProp, createKitchenWall, createPass, createStation, createTuroTuro } from "../models/kitchen";
import { bake, lathe, mat, setModelQuality, setReflections, slab, sphere } from "../models/kit";
import { createPerson, createTray, refreshPerson, type HostRole } from "../models/people";
import { pose, type Pose } from "../models/person-pose";
import { CustomerFlow, type CrowdPlan, type DayResume, type HostEvent, type KitchenEvent, type Payment, type StaffJob } from "./customers";
import type { HostStats } from "../domain/host-stand";

const ROOM_STYLES: Readonly<Record<1 | 2 | 3, RoomStyle>> = {
  1: { floorA: "#e9dcc0", floorB: "#d9c39c", wall: "#f6e7c4", trim: "#5aa9d6", awning: "#d9533f" },
  2: { floorA: "#f4efe6", floorB: "#e3d3b5", wall: "#f3e6d4", trim: "#38a89a", awning: "#38a89a" },
  3: { floorA: "#f4efe6", floorB: "#3b3f46", wall: "#e8f1ee", trim: "#8f3b4b", awning: "#8f3b4b" },
};
const DIRT_SPOTS = 14;
const HOST_ROLE: Readonly<Record<StageLevel, HostRole>> = { 0: "ate", 1: "manang", 2: "receptionist", 3: "maitre" };

/** Where the reception sits: a cash box beside the stall, or a desk just inside the door. */
function receptionSpot(l: Layout, stage: StageLevel): { x: number; z: number } {
  return stage === 0 ? { x: l.width / 2 + 0.7, z: l.depth / 2 - 1.2 } : { x: l.door.x - 1.25, z: l.depth / 2 - 0.85 };
}

/** The kitchen side of the serving window, where cooks put plates down. */
function kitchenSide(l: Layout): THREE.Vector3 {
  return l.kitchenWall ? new THREE.Vector3(l.pass.x, 0, l.kitchenWall.z - 0.45) : new THREE.Vector3(l.pass.x, 0, l.pass.z - 0.35);
}

/** Frees the merged meshes `bake` made and people's joints, before a group is cleared and rebuilt. */
function clearGroup(g: THREE.Object3D): void {
  g.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
    else if (o instanceof THREE.Mesh && o.userData.baked) o.geometry.dispose();
    // Painted signs and murals belong to one model; nothing else shares their picture.
    else if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshBasicMaterial && o.material.map) { o.material.map.dispose(); o.material.dispose(); }
  });
  g.clear();
}

const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const ease = (t: number) => t * t * (3 - 2 * t);
const wrap = (el: HTMLElement): HTMLElement => { const w = document.createElement("div"); w.append(el); return w; };

export interface RestaurantSceneHandlers {
  /** A customer just paid. Called during `frame`. */
  readonly onPaid: (amount: number, inspector: boolean) => void;
  /** Something happened at the host stand (a party picked, seated, a table cleared). */
  readonly onHost: (event: HostEvent) => void;
  /** Ayos mode: the player picked a piece to move, or tapped a floor tile. */
  readonly onArrange?: (event: ArrangeEvent) => void;
}

export type ArrangeEvent = { readonly kind: "pick"; readonly piece: Piece } | { readonly kind: "tile"; readonly cell: Cell };

/** What the Ayos overlay shows: the plan, the piece in hand, and pieces that can't move right now. */
export interface ArrangeView {
  readonly plan: FloorPlan;
  readonly selected?: Piece;
  readonly locked: ReadonlyArray<Piece>;
}

const pieceKey = (p: Piece): string => (p.kind === "item" ? `item:${p.id}` : `${p.kind}:${p.index}`);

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
  /** The Ayos overlay: floor tiles, the piece in hand, and a Move tag over every piece. */
  private readonly ayos = new THREE.Group();
  private ayosChips: CSS2DObject[] = [];
  private ayosView?: ArrangeView;
  private stage: StageLevel = 0;
  /** What the room, tables and decor were last built from, so a quality change can build them again. */
  private rebuildAll?: () => void;
  private ownedDecor: ReadonlyArray<DecorId> = [];
  /** A soft studio light for metal to reflect; made once, when first needed. */
  private studio?: THREE.Texture;
  private frameCount = 0;
  private pointerDown?: { x: number; y: number };
  private seats: ReturnType<typeof seatsFor> = [];
  private built = { tables: 0, stoves: 0 };
  /** Where tables, stoves and floor decor stand, from the floor plan. */
  private spots: FloorSpots = { tables: [], stoves: [], items: {} };
  private lastHover = 0;
  private lastHoverText = 0;
  private hoverTag?: { obj: CSS2DObject; el: HTMLElement; table: number };
  private cooks: Walker[] = [];
  private servers: Walker[] = [];
  private cleaners: Walker[] = [];
  private host?: Walker;
  private flames: Array<{ mesh: THREE.Mesh; stove: number }> = [];
  private readonly street = new Street();
  private idleFor = new Map<Walker, number>();
  private steam: Array<{ mesh: THREE.Mesh; origin: THREE.Vector3; phase: number }> = [];
  private dirt: THREE.Mesh[] = [];
  private readonly requests = new Map<number, CSS2DObject>();
  private kitchenDoor?: THREE.Object3D;
  /** Which stoves have a cook today (chefs on a day off leave theirs empty). */
  private cooksIn: boolean[] = [];
  private offToday: ReadonlyArray<number> = [];
  private lastStaffT = 0;
  private fans: THREE.Group[] = [];
  private fish?: THREE.Object3D;
  private cleanliness = 1;
  private busy = 0.3;
  private flight?: { fromT: THREE.Vector3; toT: THREE.Vector3; fromP: THREE.Vector3; toP: THREE.Vector3; t: number };
  private lastMs = 0;
  private clock = 0;
  private active = true;

  constructor(container: HTMLElement, rng: Rng, private readonly handlers: RestaurantSceneHandlers, private quality: QualityLevel) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    // Shadows are redrawn on a beat set by the quality level; see `frame`.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.domElement.className = "world-canvas";
    this.renderer.domElement.setAttribute("aria-label", "Your restaurant in 3D. Drag to turn, pinch or scroll to zoom.");
    this.labels.domElement.className = "world-labels";
    container.append(this.renderer.domElement, this.labels.domElement);

    this.scene.background = new THREE.Color("#e9e2cf");
    this.scene.fog = new THREE.Fog("#e9e2cf", 40, 90);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0005;
    // Rounded shapes need a nudge along the normal, or they stripe themselves with shadow.
    this.sun.shadow.normalBias = 0.025;
    this.applyQuality();
    const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.MeshLambertMaterial({ color: "#a9c97f" }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.12;
    ground.receiveShadow = true;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(120, ROAD_WIDTH), new THREE.MeshLambertMaterial({ color: "#8e8a84" }));
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, -0.1, 0);
    road.receiveShadow = true;
    this.scene.add(this.hemi, this.sun, this.sun.target, ground, road, this.roomGroup, this.furniture, this.decorGroup, this.staff, this.crowd, this.bubbleAnchor, this.street.group);
    this.road = road;

    this.flow = new CustomerFlow(this.crowd, rng, (e) => this.handlers.onHost(e), (j) => this.staffJob(j), (e) => this.kitchenEvent(e), (p) => this.pay(p));
    this.scene.add(this.rain, this.ayos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    Object.assign(this.controls, { enablePan: false, enableDamping: true, dampingFactor: 0.08, minPolarAngle: 0.3, maxPolarAngle: 1.25, rotateSpeed: 0.6 });
    this.controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
    this.controls.addEventListener("start", () => { this.flight = undefined; });
    // In Ayos a tap on the floor drops the piece in hand there; a drag still turns the camera.
    const canvas = this.renderer.domElement;
    canvas.addEventListener("pointerdown", (e) => { this.pointerDown = { x: e.clientX, y: e.clientY }; });
    canvas.addEventListener("pointerup", (e) => {
      const down = this.pointerDown;
      this.pointerDown = undefined;
      if (!this.ayosView?.selected || !down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return;
      const cell = this.floorTileAt(e.clientX, e.clientY);
      if (cell) this.handlers.onArrange?.({ kind: "tile", cell });
    });
    // With a mouse, hovering a table shows what it's doing. Touch has the tags already.
    canvas.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || e.buttons) return;
      const now = performance.now();
      if (now - this.lastHover < 100) return;
      this.lastHover = now;
      this.hoverTable(e.clientX, e.clientY);
    });
    canvas.addEventListener("pointerleave", () => this.hoverTable());

    if (new URLSearchParams(location.search).has("perf")) {
      const el = document.createElement("div");
      el.id = "perf";
      el.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:99;background:#000c;color:#9f9;font:12px monospace;padding:3px 6px;border-radius:4px;pointer-events:none";
      document.body.append(el);
      this.perf = { el, frames: 0, since: performance.now(), calls: 0, triangles: 0 };
    }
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
      this.buildRoom(s.stage, s.brand, s.decor.includes("signboard"), s.dishes.map((id) => ({ id, name: getDish(id).name, price: getDish(id).price })));
      this.frameCamera(!firstBuild);
    }
    const layout = this.layout;
    if (!layout) return;
    const plan = floorFor(s);
    this.stage = s.stage;
    this.spots = floorSpots(plan);
    const tablesKey = JSON.stringify([plan.tables, plan.stoves]);
    if (tablesKey !== this.keys.tables) { this.keys.tables = tablesKey; this.buildFurniture(layout, sameRoom); }
    // The rice station is bought as an upgrade but stands in the room like decor.
    const decorKey = `${s.decor.join(",")}|${JSON.stringify(plan.items)}`;
    if (decorKey !== this.keys.decor) { this.keys.decor = decorKey; this.buildDecor(layout, s.decor); }
    const staffKey = `${s.stage}|${JSON.stringify(plan.stoves)}|${s.servers}|${s.cleaners}|${s.headChef}|${s.upgrades.join(",")}|${this.offToday.join(",")}`;
    if (staffKey !== this.keys.staff) { this.keys.staff = staffKey; this.buildStaff(s); }
    this.cleanliness = s.cleanliness;
  }

  /** Switches the graphics quality while the game runs: same day, same guests, same camera. */
  setQuality(quality: QualityLevel): void {
    if (quality === this.quality) return;
    this.quality = quality;
    this.applyQuality();
    this.resize();
    this.rebuildAll?.();
    this.flow.refreshModels();
    this.staff.children.forEach(refreshPerson);
  }

  private applyQuality(): void {
    const q = QUALITY[this.quality];
    setModelQuality(this.quality);
    if (q.reflections && !this.studio) {
      const maker = new THREE.PMREMGenerator(this.renderer), room = new RoomEnvironment();
      this.studio = maker.fromScene(room, 0.04).texture;
      room.dispose();
      maker.dispose();
    }
    setReflections(q.reflections ? this.studio ?? null : null);
    this.sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.frameCount = 0;
  }

  startDay(plan: CrowdPlan, busy: number, rain = false, resume?: DayResume): void {
    this.busy = busy;
    this.flow.startDay(plan, resume);
    this.rain.visible = rain;
  }

  /** How full the dining room is, 0 to 1 (for the crowd murmur). */
  get busyFraction(): number { return this.seats.length ? this.flow.busySeats.length / this.seats.length : 0; }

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
        const stoves = this.spots.stoves;
        const stove = stoves[Math.floor(hash(id, 7) * Math.max(1, stoves.length))] ?? stoves[0];
        return new THREE.Vector3(stove?.x ?? 0, 2.3, stove?.z ?? 0);
      }
      case "vip": return new THREE.Vector3(l.door.x, 2.3, l.door.z + 0.3);
    }
  }

  /** Staff work at a human pace, so on Fast they fall behind. */
  setSpeed(speed: number): void { this.flow.setSpeed(speed); }

  /** Frame rate and draw calls, shown when the page is opened with ?perf. */
  private perf?: { el: HTMLElement; frames: number; since: number; calls: number; triangles: number };

  private tickPerf(timeMs: number): void {
    const p = this.perf;
    if (!p) return;
    const info = this.renderer.info.render;
    p.frames++;
    // The heaviest frame counts: the ones that also redraw the shadows.
    p.calls = Math.max(p.calls, info.calls);
    p.triangles = Math.max(p.triangles, info.triangles);
    if (timeMs - p.since < 500) return;
    p.el.textContent = `${Math.round((p.frames * 1000) / (timeMs - p.since))} fps · ${p.calls} draws · ${(p.triangles / 1000).toFixed(0)}k tris · ${this.quality}`;
    p.el.dataset.fps = String(Math.round((p.frames * 1000) / (timeMs - p.since)));
    p.el.dataset.calls = String(p.calls);
    p.el.dataset.quality = this.quality;
    p.frames = p.calls = p.triangles = 0;
    p.since = timeMs;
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
    // Keep a hovered table's words fresh while the mouse rests on it.
    const hov = this.hoverTag;
    if (hov && timeMs - this.lastHoverText > 300) {
      this.lastHoverText = timeMs;
      const text = this.flow.tableStatus(hov.table);
      if (text && hov.el.textContent !== text) hov.el.textContent = text;
    }
    const dt = Math.min(0.1, (timeMs - (this.lastMs || timeMs)) / 1000);
    this.lastMs = timeMs;
    this.clock += gameDt;
    this.flow.update(gameDt);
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
    this.street.update(dt, Math.max(0, dayProgress - 0.6) / 0.4);
    if (this.fish) this.fish.position.x = Math.sin(timeMs / 1500) * 0.25;
    if (this.rain.visible) this.rain.position.y = -((timeMs / 1000) * 14 % 12);
    this.updateLight(dayProgress);
    if (this.rain.visible) { this.sun.intensity *= 0.45; this.hemi.intensity *= 0.7; }
    if (!this.active) return;
    this.updateFlight(dt);
    this.controls.update();
    this.renderer.shadowMap.needsUpdate = this.frameCount++ % QUALITY[this.quality].shadowEvery === 0;
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
    this.tickPerf(timeMs);
  }

  // ---------- building ----------

  /** Shows or hides the Ayos overlay. Call again after every change to redraw it. */
  setArranging(view: ArrangeView | undefined): void {
    clearGroup(this.ayos);
    for (const c of this.ayosChips) c.removeFromParent();
    this.ayosChips = [];
    this.ayosView = view;
    if (view) this.hoverTable();
    this.labels.domElement.classList.toggle("arranging", !!view);
    if (!view) return;
    const { plan } = view;
    const grid = gridSize(plan.stage);
    const tiles: Array<{ x: number; z: number; kitchen: boolean }> = [];
    for (let r = 0; r < grid.rows; r++) for (let c = 0; c < grid.cols; c++) {
      const open = isOpenTile(plan.stage, { c, r });
      if (open) tiles.push({ x: grid.x0 + (c + 0.5) * CELL, z: grid.z0 + (r + 0.5) * CELL, kitchen: open === "kitchen" });
    }
    const tileGeo = new THREE.PlaneGeometry(CELL * 0.86, CELL * 0.86).rotateX(-Math.PI / 2);
    const mesh = new THREE.InstancedMesh(tileGeo, new THREE.MeshBasicMaterial({ color: "#fbf7ee", transparent: true, opacity: 0.42, depthWrite: false }), tiles.length);
    const m = new THREE.Matrix4();
    tiles.forEach((tile, i) => { m.makeTranslation(tile.x, 0.025, tile.z); mesh.setMatrixAt(i, m); mesh.setColorAt(i, new THREE.Color(tile.kitchen ? "#f2b705" : "#fbf7ee")); });
    mesh.userData.baked = true;
    this.ayos.add(mesh);
    const locked = new Set(view.locked.map(pieceKey));
    for (const { piece, at } of placedPieces(plan)) {
      const key = pieceKey(piece), on = view.selected && pieceKey(view.selected) === key;
      if (on) this.ayos.add(this.footprintMesh(plan.stage, piece, at, "#2f9e5b", 0.5));
      const spot = spotOf(plan.stage, piece, at);
      const b = document.createElement("button");
      b.className = `ayos-chip${on ? " on" : ""}`;
      b.dataset.piece = key;
      b.dataset.cell = `${at.c},${at.r}`;
      b.setAttribute("aria-pressed", String(!!on));
      b.setAttribute("aria-label", `${on ? "Moving" : "Move"} ${pieceName(piece)}`);
      b.textContent = on ? "Moving" : "Move";
      if (locked.has(key)) { b.disabled = true; b.title = "Guests are here. Move it when they leave."; b.textContent = "In use"; }
      b.addEventListener("click", (e) => { e.stopPropagation(); this.handlers.onArrange?.({ kind: "pick", piece }); });
      const obj = new CSS2DObject(wrap(b));
      obj.element.classList.add("ayos-chip-wrap");
      obj.position.set(spot.x, piece.kind === "stove" ? 1.9 : 1.35, spot.z);
      this.scene.add(obj);
      this.ayosChips.push(obj);
    }
  }

  /** A red flash where a piece can't go. */
  flashBadSpot(piece: Piece, at: Cell): void {
    if (!this.ayosView) return;
    const flash = this.footprintMesh(this.ayosView.plan.stage, piece, at, "#d62f3c", 0.55);
    this.ayos.add(flash);
    setTimeout(() => { flash.removeFromParent(); flash.geometry.dispose(); }, 650);
  }

  /** Tutorial mode: guests don't lose patience. */
  setCalm(on: boolean): void { this.flow.calm = on; }

  /** Shows (or hides, with no point) the status tag over the table under the mouse. */
  private hoverTable(clientX?: number, clientY?: number): void {
    let table = -1;
    if (clientX !== undefined && clientY !== undefined && !this.ayosView) {
      const hit = this.floorPoint(clientX, clientY);
      if (hit) {
        let best = 0.9;
        this.spots.tables.forEach((sp, i) => { const d = Math.hypot(sp.x - hit.x, sp.z - hit.z); if (d < best) { best = d; table = i; } });
      }
    }
    const text = table >= 0 ? this.flow.tableStatus(table) : undefined;
    const spot = this.spots.tables[table];
    if (!text || !spot) {
      this.hoverTag?.obj.removeFromParent();
      this.hoverTag = undefined;
      return;
    }
    if (!this.hoverTag) {
      const el = document.createElement("div");
      el.className = "table-hover-tag";
      el.setAttribute("role", "status");
      const obj = new CSS2DObject(wrap(el));
      this.hoverTag = { obj, el, table };
    }
    this.hoverTag.table = table;
    if (this.hoverTag.el.textContent !== text) this.hoverTag.el.textContent = text;
    this.hoverTag.obj.position.set(spot.x, 1.35, spot.z);
    if (!this.hoverTag.obj.parent) this.scene.add(this.hoverTag.obj);
  }

  /** Live floor numbers for the HUD status line. */
  get floorStatus(): { free: number; total: number; toClear: number; inLine: number } { return this.flow.floorStatus; }

  /** Tables currently in use by guests, so Ayos can lock them. */
  get tablesInUse(): ReadonlyArray<number> { return this.flow.tablesInUse; }

  private footprintMesh(stage: StageLevel, piece: Piece, at: Cell, color: string, opacity: number): THREE.Mesh {
    const { w, h } = footprint(stage, piece);
    const grid = gridSize(stage);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w * CELL - 0.06, h * CELL - 0.06).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    mesh.position.set(grid.x0 + (at.c + w / 2) * CELL, 0.035, grid.z0 + (at.r + h / 2) * CELL);
    mesh.userData.baked = true;
    return mesh;
  }

  private floorTileAt(clientX: number, clientY: number): Cell | undefined {
    const hit = this.floorPoint(clientX, clientY);
    return hit ? tileAt(this.stage, hit.x, hit.z) : undefined;
  }

  /** Where a screen point lands on the floor (y = 0). */
  private floorPoint(clientX: number, clientY: number): THREE.Vector3 | undefined {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3()) ?? undefined;
  }

  private buildRoom(stage: StageLevel, brand: string, hasSign: boolean, menu: ReadonlyArray<MenuItem>, layout: Layout = layoutFor(stage)): void {
    this.layout = layout;
    // Rebuilding on the same layout keeps guests at their tables.
    this.rebuildAll = () => {
      this.buildRoom(stage, brand, hasSign, menu, layout);
      this.buildFurniture(layout, true);
      this.buildDecor(layout, this.ownedDecor);
    };
    clearGroup(this.roomGroup);
    this.road.position.z = layout.depth / 2 + ROAD_OFFSET;
    this.roomGroup.add(stage === 0 ? createStall(layout.width, layout.depth) : createRoom(layout.width, layout.depth, ROOM_STYLES[stage]));
    this.kitchenDoor = undefined;
    if (layout.kitchenWall) {
      const w = layout.kitchenWall, back = -layout.depth / 2;
      const wall = createKitchenWall(layout.width, w, stage === 0 ? "#5aa9d6" : ROOM_STYLES[stage].trim);
      wall.position.z = w.z;
      this.roomGroup.add(wall);
      this.kitchenDoor = wall.userData.door as THREE.Object3D | undefined;
      // Grey kitchen tiles, so back-of-house reads as a different room.
      const floor = new THREE.Mesh(slab(layout.width - 0.2, 0.02, w.z - back - 0.1), mat("#cfd6d6", { rough: 0.6 }));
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
    this.street.build(layout);
    const desk = createReception(stage);
    const r = receptionSpot(layout, stage);
    desk.position.set(r.x, 0, r.z);
    this.roomGroup.add(desk);
    this.fans = [];
    for (const p of layout.props) {
      const g = createProp(p.kind, { menu, brand, founded: dateOf(1).year });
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
    // The whole room (walls, floor, counters, props) becomes a handful of draw calls.
    bake(this.roomGroup);
  }

  private buildFurniture(layout: Layout, sameRoom: boolean): void {
    clearGroup(this.furniture);
    const { tables: tableSpots, stoves: stoveSpots } = this.spots;
    const tables = tableSpots.length, stoves = stoveSpots.length;
    const seats = seatsFor(layout.tableKind, tableSpots);
    this.seats = seats;
    // Pieces bought just now pop in; the rest are rebuilt in place.
    const fresh = (kind: "tables" | "stoves", i: number, g: THREE.Object3D) => {
      if (sameRoom && i >= this.built[kind]) { g.scale.setScalar(0.01); g.userData.grow = 0; }
    };
    const plates: Array<THREE.Object3D | undefined> = [];
    tableSpots.forEach((slot, i) => {
      const mine = seats.filter((s) => s.table === i);
      const t = createTable(layout.tableKind, slot, mine, i);
      plates.push(...t.plates);
      fresh("tables", i, t.group);
      this.furniture.add(t.group);
    });
    this.steam = [];
    this.flames = [];
    stoveSpots.forEach((slot, i) => {
      const st = createStation(i);
      st.position.set(slot.x, 0, slot.z);
      fresh("stoves", i, st);
      this.furniture.add(st);
      for (const dx of [-0.2, 0.2]) {
        const flame = new THREE.Mesh(lathe([[0.03, -0.05], [0.055, -0.02], [0.04, 0.03], [0, 0.09]], 7), mat("#ff9a3c", { emissive: "#ff7a1a" }));
        flame.position.set(slot.x + dx, 0.93, slot.z);
        this.furniture.add(flame);
        this.flames.push({ mesh: flame, stove: i });
      }
      if (layout.kitchenWall) {
        const hood = createHood();
        hood.position.set(slot.x, 0, slot.z);
        this.furniture.add(hood);
      }
      for (let k = 0; k < 3; k++) {
        const mesh = new THREE.Mesh(sphere(0.07, 7), mat("#ffffff", { opacity: 0.4 }));
        this.furniture.add(mesh);
        this.steam.push({ mesh, origin: new THREE.Vector3(slot.x - 0.2, 1.2, slot.z), phase: k / 3 + i * 0.17 });
      }
    });
    for (const child of this.furniture.children) if (child instanceof THREE.Group) bake(child);
    this.built = { tables, stoves };
    this.flow.setSeats(layout, seats, plates, tableSpots);
  }

  private buildDecor(layout: Layout, owned: ReadonlyArray<DecorId>): void {
    clearGroup(this.decorGroup);
    this.ownedDecor = owned;
    this.fish = undefined;
    const rice = this.spots.items.rice;
    if (rice) {
      const g = createRiceStation();
      g.position.set(rice.x, 0, rice.z);
      // Faces into the room from whichever side it's nearer.
      g.rotation.y = rice.x < 0 ? Math.PI / 2 : -Math.PI / 2;
      this.decorGroup.add(g);
      bake(g);
    }
    for (const id of owned) {
      if (id === "signboard") continue;
      const at = id === "plants" || id === "aquarium" ? this.spots.items[id] : layout.decor[id];
      if (!at) continue;
      const g = createDecor(id, layout);
      g.position.set(at.x, 0, at.z);
      this.decorGroup.add(g);
      if (id === "aquarium") this.fish = g.userData.fish as THREE.Object3D | undefined;
      bake(g);
    }
  }

  private buildStaff(s: GameState): void {
    clearGroup(this.staff);
    this.idleFor.clear();
    const layout = this.layout;
    if (!layout) return;
    // Stove 0 is the owner's; each other stove belongs to a chef, who may have the day off.
    this.cooksIn = Array.from({ length: s.stoves }, (_, i) => i === 0 || !this.offToday.includes(s.chefs[i - 1]?.id ?? -1));
    this.cooks = Array.from({ length: s.stoves }, (_, i) => {
      const slot = this.spots.stoves[i] ?? { x: 0, z: 0 };
      const p = this.addStaff(createPerson(i === 0 ? "owner" : "cook", 40 + i));
      p.visible = this.cooksIn[i] ?? true;
      return this.walker(p, new THREE.Vector3(slot.x, 0, slot.z + 0.6));
    });
    this.headChef = undefined;
    if (s.headChef) {
      const chef = this.addStaff(createPerson("chef", 70));
      this.headChef = chef;
      chef.position.set(layout.pass.x - 1.2, 0, kitchenSide(layout).z);
      chef.rotation.y = 0;
    }
    const home = (k: number, n: number) => new THREE.Vector3(layout.pass.x + (k - (n - 1) / 2) * 0.5, 0, layout.pass.z + 0.55);
    this.servers = Array.from({ length: Math.min(10, s.servers) }, (_, i) => this.walker(this.addStaff(createPerson("server", 60 + i)), home(i, Math.min(10, s.servers)), { tray: true }));
    this.cleaners = Array.from({ length: Math.min(8, s.cleaners) }, (_, i) =>
      this.walker(this.addStaff(createPerson("cleaner", 80 + i)), new THREE.Vector3((i % 2 ? 1 : -1) * (layout.width / 2 - 0.6), 0, (layout.kitchenWall?.z ?? 0) + 0.8 + i * 0.4), { dwell: "mop" }));
    this.guard = undefined;
    if (s.upgrades.includes("guard")) {
      const guard = this.addStaff(createPerson("guard", 95));
      guard.position.set(layout.door.x + 0.75, 0, layout.door.z + 0.35);
      this.guard = guard;
    }
    this.host = undefined;
    if (s.upgrades.includes("host")) {
      const r = receptionSpot(layout, s.stage);
      const person = this.addStaff(createPerson(HOST_ROLE[s.stage], 90));
      this.host = this.walker(person, new THREE.Vector3(r.x, 0, r.z - 0.55));
    }
  }

  /** Wraps a person in a walker; servers get a tray that shows while they carry plates. */
  private walker(person: THREE.Group, home: THREE.Vector3, { tray = false, dwell = "idle" }: { tray?: boolean; dwell?: Pose } = {}): Walker {
    let carry: THREE.Object3D | undefined;
    if (tray) {
      carry = createTray();
      carry.position.set(0, 0.69, 0.33);
      carry.visible = false;
      person.add(carry);
    }
    return new Walker(person, home, (on) => { if (carry) carry.visible = on; }, dwell);
  }

  // ---------- staff at work ----------

  /** Staff did a floor job: send someone to actually walk over and do it. */
  private staffJob(j: StaffJob): void {
    const l = this.layout;
    if (!l) return;
    const at = j.at.clone().add(new THREE.Vector3(0.55, 0, 0.35));
    const least = (list: Walker[]) => list.toSorted((a, b) => a.queued - b.queued)[0];
    switch (j.kind) {
      case "seat": this.host?.go([{ at, dwell: 0.4 }]); return;
      case "order": least(this.servers)?.go([{ at, dwell: 1.0 }]); return;
      case "serve": least(this.servers)?.go([{ at: j.from ? new THREE.Vector3(j.from.x, 0, j.from.z + 0.5) : at, dwell: 0.3 }, { at, dwell: 0.4, carry: true }]); return;
      case "clear": (least(this.cleaners) ?? least(this.servers))?.go([{ at, dwell: 1.2 }, { at: kitchenSide(l), carry: this.cleaners.length === 0 }]); return;
    }
  }

  /** The kitchen reacts: a cook fetches ingredients for a new order, or carries a finished plate to the window. */
  private kitchenEvent(e: KitchenEvent): void {
    const l = this.layout;
    if (!l) return;
    const free = this.cooks.filter((c, i) => (this.cooksIn[i] ?? true) && !c.busy);
    const cook = free[Math.floor(Math.random() * free.length)];
    if (!cook) return;
    const fridge = l.kitchenProps.find((p) => p.kind === "fridge"), prep = l.kitchenProps.find((p) => p.kind === "prep");
    if (e === "order") cook.go([
      { at: new THREE.Vector3(fridge?.x ?? l.width / 2 - 0.6, 0, (fridge?.z ?? this.spots.stoves[0]?.z ?? 0) + 0.55), dwell: 0.7 },
      ...(prep ? [{ at: new THREE.Vector3(prep.x, 0, prep.z - 0.5), dwell: 0.6 }] : []),
    ]);
    else cook.go([{ at: kitchenSide(l), dwell: 0.4, carry: true }]);
  }

  /** The guard stands outside by the door, turning to watch whoever walks past. */
  private guard?: THREE.Group;
  private headChef?: THREE.Group;

  private addStaff(p: THREE.Group): THREE.Group {
    this.staff.add(p);
    return p;
  }

  private frameCamera(animate: boolean): void {
    const l = this.layout;
    if (!l) return;
    // Small places get framed a bit wider so the street and passers-by stay in view.
    const size = Math.max(l.width, l.depth, 9);
    // Aim a little toward the front so the door, the line and the reception stay above the bottom bar.
    const target = new THREE.Vector3(0, 0.4, 0.9 + l.depth * 0.14);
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
    const dt = Math.min(0.1, t - this.lastStaffT);
    this.lastStaffT = t;
    this.cooks.forEach((w, k) => {
      w.update(dt);
      // At the stove: stir and sway, a bit faster on busy days.
      if (!w.busy) {
        w.person.position.x = w.home.x + Math.sin(t * pace + k) * 0.15;
        pose(w.person, "cook", t * pace * 0.6 + k);
        w.person.rotation.y = Math.PI;
      }
    });
    const busySeats = this.flow.busySeats;
    for (const w of this.servers) {
      w.update(dt);
      if (w.busy) { this.idleFor.set(w, 0); continue; }
      w.person.rotation.y = 0;
      // Idle servers check on a table now and then.
      const idle = (this.idleFor.get(w) ?? 0) + dt;
      this.idleFor.set(w, idle);
      const seat = busySeats.length ? this.seats[busySeats[Math.floor(Math.random() * busySeats.length)] ?? 0] : undefined;
      if (idle > 5 && seat) { this.idleFor.set(w, 0); w.go([{ at: new THREE.Vector3(seat.x + 0.45, 0, seat.z + 0.3), dwell: 0.8 }]); }
    }
    this.cleaners.forEach((w, k) => {
      w.update(dt);
      const mop = w.person.userData.mop as THREE.Object3D | undefined;
      if (mop) mop.rotation.y = Math.sin(t * 5 + k) * 0.6;
      if (!w.busy && Math.random() < dt * 0.15) {
        w.go([{ at: new THREE.Vector3((Math.random() - 0.5) * (l.width - 1.4), 0, (l.kitchenWall?.z ?? -l.depth / 2 + 2) + 0.8 + Math.random() * (l.depth / 2 - 1)), dwell: 1.5 }]);
      }
    });
    if (this.guard) { this.guard.rotation.y = Math.sin(t * 0.4) * 0.8; pose(this.guard, "idle", t); }
    if (this.headChef) pose(this.headChef, "idle", t + 3);
    if (this.host) {
      this.host.update(dt);
      if (!this.host.busy) this.host.person.rotation.y = 0;
    }
    // Flames dance under the pots while someone's cooking.
    for (const f of this.flames) {
      const lit = this.cooksIn[f.stove] ?? true;
      f.mesh.visible = lit;
      if (lit) f.mesh.scale.set(1, 0.6 + Math.random() * (0.5 + this.busy * 0.6), 1);
    }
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

  private pay(p: Payment): void {
    this.popMoney(p);
    this.handlers.onPaid(p.amount, p.inspector);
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
    this.flow.setCompact(w < 600);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, QUALITY[this.quality].pixelRatio));
    this.renderer.setSize(w, h, false);
    this.labels.setSize(w, h);
    const wasPortrait = this.camera.aspect < 1;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (wasPortrait !== this.camera.aspect < 1 && this.layout) this.frameCamera(false);
  }
}
