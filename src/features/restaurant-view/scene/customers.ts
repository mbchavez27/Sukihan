import * as THREE from "three";
import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { between, pickOne, pickWeighted, type Rng } from "@/lib/rng";
import { partySizes, rushTime, type DayKind, type FloorHelp } from "@/features/restaurant";
import { getDish, type DishId } from "@/features/game-data";
import { foodImg } from "@/features/food-art";
import { say, type LineKind } from "@/features/dialogue";
import { setPlateFood } from "../models/food";
import { HostStand, type HostStats, type Who } from "../domain/host-stand";
import { seatsAtTable } from "@/features/restaurant";
import type { Layout, Seat, Spot } from "../domain/layout";
import { createPerson, refreshPerson } from "../models/people";
import { pose } from "../models/person-pose";

/** What the day looks like on screen. Counts are already scaled down for very busy days. */
/** Seconds of meal left (as a share of the day) when unli rice guests ask for a refill. */
const UNLI_CALL = 0.03;

export interface CrowdPlan {
  readonly served: number;
  readonly lost: number;
  /** Money each on-screen diner pays, so the sum matches the day's revenue. */
  readonly billEach: number;
  /** 0..1 chance a party leaves smiling. */
  readonly happyChance: number;
  /** Length of the business day in game seconds. */
  readonly dayLength: number;
  /** Who helps on the floor when you don't tap, and how fast (0 = nobody hired for that job). */
  readonly help: FloorHelp;
  /** A Golden Spoon inspector eats here today; `pleased` decides their face on the way out. */
  readonly inspector?: { readonly pleased: boolean };
  /** What's on the menu today; the special gets ordered more. */
  readonly menu: ReadonlyArray<DishId>;
  readonly special?: DishId;
  /** Game seconds the kitchen needs for one table's order. */
  readonly cookSeconds: number;
  /** Weekdays: a lunch rush of office workers. Weekends: families and a big dinner rush. */
  readonly kind: DayKind;
}

/** Where a day stood when the page was reloaded. */
export interface DayResume {
  /** Seconds into the business day. */
  readonly clock: number;
  readonly stats: HostStats;
}

export interface Payment { readonly amount: number; readonly at: THREE.Vector3; readonly happy: boolean; readonly inspector: boolean }

/** A job a staff member walks over to do, so the scene can animate them. */
export interface StaffJob { readonly kind: "seat" | "order" | "serve" | "clear"; readonly at: THREE.Vector3; readonly from?: THREE.Vector3 }
/** Kitchen moments: an order came in, a plate is ready at the window. */
export type KitchenEvent = "order" | "ready";

/** Host-stand moments the controller turns into sounds. */
export type HostEvent = "select" | "seat" | "clear" | "wrong" | "order" | "serve" | "ready" | "walkout" | "bill" | "paid";

/** queued → to-seat → ordering → cooking → ready (plate at the window) → eating → bill (waiting to pay) → leaving. */
type Phase = "arriving" | "queued" | "to-seat" | "ordering" | "cooking" | "ready" | "eating" | "bill" | "leaving";
const AT_TABLE: ReadonlyArray<Phase> = ["to-seat", "ordering", "cooking", "ready", "eating", "bill"];

interface Party {
  readonly id: number;
  readonly members: THREE.Group[];
  readonly lost: boolean;
  happy: boolean;
  readonly inspector: boolean;
  phase: Phase;
  /** One path per member; a party moves on once everyone has arrived. */
  paths: THREE.Vector3[][];
  table?: number;
  timer: number;
  waited: number;
  tag?: { obj: CSS2DObject; el: HTMLButtonElement };
  /** The table's bubble: "Order", then the dish cooking. */
  tableTag?: { obj: CSS2DObject; el: HTMLElement };
  /** The plate waiting at the kitchen window. */
  serveTag?: { obj: CSS2DObject; el: HTMLButtonElement };
  dish?: DishId;
  emote?: THREE.Sprite;
}

const WALK_SPEED = 3.2;
const GIVE_UP_AFTER = 2.5;
const EMOTE_SECONDS = 1.6;
/** All the timers below are game seconds in a normal 180-second day; shorter test days scale them down. */
const NORMAL_DAY = 180;
/** Game seconds a party waits at the door before a server seats them for you. */
export const STAFF_SEAT_AFTER = 7;
/** Game seconds before a server takes an order, or carries out a ready plate, for you. */
export const STAFF_ORDER_AFTER = 6;
export const STAFF_SERVE_AFTER = 5;
export const STAFF_CLEAR_AFTER = 12;
export const STAFF_BILL_AFTER = 5;
/** Game seconds a group will stand in line before storming off. */
export const PATIENCE = 20;
/** Groups that see this many already waiting don't bother joining the line. */
export const MAX_LINE = 8;

const SPEECH_SECONDS = 2.6;


function faceTexture(color: string, smile: boolean): THREE.SpriteMaterial {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d");
  if (x) {
    x.fillStyle = color; x.strokeStyle = "#2b2622"; x.lineWidth = 5;
    x.beginPath(); x.arc(32, 32, 26, 0, 7); x.fill(); x.stroke();
    x.fillStyle = "#2b2622";
    x.beginPath(); x.arc(23, 27, 4, 0, 7); x.arc(41, 27, 4, 0, 7); x.fill();
    x.beginPath();
    if (smile) x.arc(32, 34, 13, 0.15 * Math.PI, 0.85 * Math.PI); else x.arc(32, 50, 12, 1.15 * Math.PI, 1.85 * Math.PI);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({ map: t, depthTest: false });
}

const v = (x: number, z: number) => new THREE.Vector3(x, 0, z);

function button(className: string, html: string, label: string, onTap: () => void): { obj: CSS2DObject; el: HTMLButtonElement } {
  const el = document.createElement("button");
  el.className = className;
  el.innerHTML = html;
  el.setAttribute("aria-label", label);
  el.addEventListener("click", (e) => { e.stopPropagation(); onTap(); });
  // CSS2DRenderer sets an inline transform on its element, so the animated button sits in a plain wrapper.
  const wrap = document.createElement("div");
  wrap.append(el);
  return { obj: new CSS2DObject(wrap), el };
}

/**
 * Diner Dash at the door. Parties of 1 to 4 walk up and wait with a patience ring. Tap a party, then tap
 * a table that fits; after they eat, tap the dirty table to clear it. If you don't, staff do it, slower.
 * Parties the rules turned away just walk up, frown and leave.
 */
export class CustomerFlow {
  private readonly happyFace = faceTexture("#9be07f", true);
  private readonly angryFace = faceTexture("#ff8a7a", false);
  private readonly pool: THREE.Group[] = [];
  private readonly markers = new THREE.Group();
  /** What was last served at each seat, so plates survive a rebuild of the tables. */
  private readonly dishAt = new Map<number, DishId>();
  private parties: Party[] = [];
  private arrivals: Array<{ at: number; size: number; lost: boolean; happy: boolean; inspector?: boolean }> = [];
  private seats: ReadonlyArray<Seat> = [];
  /** Where each table stands. */
  private tables: ReadonlyArray<Spot> = [];
  private plates: ReadonlyArray<THREE.Object3D | undefined> = [];
  private host = new HostStand([]);
  private seatMarkers: Array<{ obj: CSS2DObject; el: HTMLButtonElement } | undefined> = [];
  private clearTags = new Map<number, { obj: CSS2DObject; el: HTMLButtonElement }>();
  private selected?: Party;
  private layout?: Layout;
  private clock = 0;
  private plan?: CrowdPlan;
  private seed = 0;
  private nextId = 0;
  private speech: Array<{ obj: CSS2DObject; life: number }> = [];

  /** Current game speed: staff work at a human pace, so on Fast they fall behind. */
  private speed = 1;
  /** Phones show fewer tags and speech bubbles at once so the screen stays readable. */
  private compact = false;

  constructor(
    private readonly parent: THREE.Group,
    private readonly rng: Rng,
    private readonly onHost: (e: HostEvent) => void = () => {},
    private readonly onJob: (j: StaffJob) => void = () => {},
    private readonly onKitchen: (e: KitchenEvent) => void = () => {},
    /** Pays a bill right away (tapped bills don't wait for the next frame). */
    private readonly onPay: (p: Payment) => void = () => {},
  ) {
    parent.add(this.markers);
  }

  get hostStats(): HostStats { return this.host.stats; }

  /** Scales a timer written for a normal day to today's day length. */
  private t(seconds: number): number { return seconds * ((this.plan?.dayLength ?? NORMAL_DAY) / NORMAL_DAY); }

  setSpeed(speed: number): void { this.speed = Math.max(1, speed); }
  setCompact(on: boolean): void { this.compact = on; }
  /** Waiting groups that show a tappable tag; the rest of the line waits its turn. */
  private get visibleTags(): number { return this.compact ? 3 : 4; }
  private get maxSpeech(): number { return this.compact ? 1 : 3; }

  /** Game seconds before staff do a job themselves: never if nobody's hired, and slower in game time on Fast. */
  private staffAfter(base: number, rate: number): number {
    return rate > 0 ? (this.t(base) / rate) * this.speed : Infinity;
  }

  private patience(): number { return this.t(PATIENCE) * (this.plan?.help.patience ?? 1); }

  /** Tutorial mode: guests wait as long as it takes, so nobody storms off while the player learns. */
  calm = false;

  /** Tables with guests at them, on their way, or waiting to be cleared: they can't be moved right now. */
  get tablesInUse(): ReadonlyArray<number> {
    return this.host.tables.flatMap((st, i) => (st.kind === "free" ? [] : [i]));
  }

  /** Live floor numbers for the HUD status line. */
  get floorStatus(): { free: number; total: number; toClear: number; inLine: number } {
    const tables = this.host.tables;
    return {
      free: tables.filter((st) => st.kind === "free").length,
      total: tables.length,
      toClear: tables.filter((st) => st.kind === "dirty").length,
      inLine: this.parties.filter((p) => p.phase === "queued" && !p.lost).length,
    };
  }

  /** What a table is doing, in words, for the mouse-hover tag. */
  tableStatus(table: number): string | undefined {
    const st = this.host.tables[table];
    if (!st) return undefined;
    const name = `Table ${table + 1}`;
    if (st.kind === "free") return `${name} · free · ${this.host.capacity(table)} seats`;
    if (st.kind === "dirty") return `${name} · needs clearing`;
    const p = this.parties.find((x) => x.table === table && !x.lost && x.phase !== "leaving");
    const doing: Partial<Record<Phase, string>> = {
      "to-seat": "guests sitting down", ordering: "ready to order", cooking: "waiting for food",
      ready: "food is up, serve it", eating: "eating", bill: "wants the bill",
    };
    return `${name} · ${(p && doing[p.phase]) ?? "taken"}${p ? ` · ${p.members.length} guest${p.members.length === 1 ? "" : "s"}` : ""}`;
  }

  /** Seats indexes with someone sitting (or walking) to them; servers and requests aim here. */
  get busySeats(): ReadonlyArray<number> {
    return this.parties.flatMap((p) => (p.table !== undefined && AT_TABLE.includes(p.phase) ? this.seatsAt(p.table).slice(0, p.members.length) : []));
  }

  /** Seats and plates for the current tables. On a move to a new place, everyone inside goes home. */
  setSeats(layout: Layout, seats: ReadonlyArray<Seat>, plates: ReadonlyArray<THREE.Object3D | undefined>, tables: ReadonlyArray<Spot>): void {
    const relayout = layout !== this.layout;
    this.layout = layout;
    this.seats = seats;
    this.plates = plates;
    this.tables = tables;
    const caps = tables.map((_, i) => seatsAtTable(layout.tableKind, i));
    if (relayout) {
      for (const p of this.parties) if (p.phase !== "leaving") this.sendHome(p, false);
      this.host = new HostStand(caps);
    } else this.host.resize(caps);
    plates.forEach((plate, i) => { const dish = this.dishAt.get(i); if (dish) setPlateFood(plate, dish); });
    this.rebuildMarkers();
    this.syncPlates();
  }

  /**
   * Opens the doors. With `resume`, the day picks up where a reload left it: the clock and the
   * host tally carry over, and only guests due after that moment come in.
   */
  startDay(plan: CrowdPlan, resume?: DayResume): void {
    this.plan = plan;
    this.clock = resume?.clock ?? 0;
    this.host.reset(resume?.stats);
    for (const t of this.clearTags.values()) t.obj.removeFromParent();
    this.clearTags.clear();
    this.syncPlates();
    // People come in two waves, lunch and dinner. Nobody new after ~8:30 PM.
    const when = () => Math.min(rushTime(this.rng, plan.kind), 0.8) * plan.dayLength;
    const sizes = partySizes(plan.kind);
    const group = (people: number, lost: boolean) => {
      const out: Array<{ at: number; size: number; lost: boolean; happy: boolean }> = [];
      for (let left = people; left > 0;) {
        const size = Math.min(left, pickWeighted(this.rng, sizes) ?? 2);
        out.push({ at: when(), size, lost, happy: !lost && this.rng() < plan.happyChance });
        left -= size;
      }
      return out;
    };
    this.arrivals = [
      ...group(plan.served, false),
      ...group(plan.lost, true),
      ...(plan.inspector ? [{ at: plan.dayLength * 0.12, size: 1, lost: false, happy: plan.inspector.pleased, inspector: true }] : []),
    ].filter((a) => a.at >= this.clock).sort((a, b) => a.at - b.at);
  }

  /** Pays everyone still eating at closing time and returns the total. */
  closeUp(): number {
    let total = 0;
    for (const p of this.parties) {
      if (p.lost || p.phase === "leaving") continue;
      const seated = AT_TABLE.includes(p.phase);
      if (seated) total += this.bill(p);
      this.sendHome(p, seated);
    }
    this.select(undefined);
    this.arrivals = [];
    return total;
  }

  update(dt: number): void {
    if (!this.layout || !this.plan) return;
    this.clock += dt;
    while (this.arrivals[0] && this.arrivals[0].at <= this.clock) {
      const a = this.arrivals.shift();
      if (a) this.spawn(a.size, a.lost, a.happy, a.inspector);
    }
    let spot = 0;
    for (const p of this.parties) {
      switch (p.phase) {
        case "arriving": case "to-seat": case "leaving":
          if (this.walk(p, dt)) this.arrive(p);
          break;
        case "queued":
          this.stand(p, spot++);
          if (!this.calm) p.waited += dt;
          if (p.lost) { if (p.waited > GIVE_UP_AFTER) { this.showEmote(p, false); this.sendHome(p, false); } break; }
          this.updatePatience(p);
          if (p.waited >= this.patience()) { this.stormOff(p); break; }
          // First in line gets seated by staff once they've waited long enough.
          if (p.waited >= this.staffAfter(STAFF_SEAT_AFTER, this.plan.help.seat) && this.firstWaiting() === p) this.seatAt(p, this.host.bestTable(p.members.length), "staff");
          else if (p.waited > this.patience() * 0.5 && p.waited - dt <= this.patience() * 0.5) this.speak(p, "waitingLong", 0.7);
          break;
        case "ordering":
          if (!this.calm) p.waited += dt;
          // With nobody to take orders, the ring shows the group getting restless instead.
          this.ring(p.tableTag?.el, 1 - p.waited / Math.min(this.staffAfter(STAFF_ORDER_AFTER, this.plan.help.order), this.patience()));
          if (p.waited >= this.staffAfter(STAFF_ORDER_AFTER, this.plan.help.order)) this.takeOrder(p, "staff");
          else if (p.waited >= this.patience()) this.stormOff(p);
          break;
        case "cooking":
          p.timer -= dt;
          this.ring(p.tableTag?.el, 1 - p.timer / this.plan.cookSeconds);
          if (p.timer <= 0) this.plateUp(p);
          break;
        case "ready":
          if (!this.calm) p.waited += dt;
          this.ring(p.serveTag?.el, 1 - p.waited / Math.min(this.staffAfter(STAFF_SERVE_AFTER, this.plan.help.serve), this.patience()));
          if (p.waited >= this.staffAfter(STAFF_SERVE_AFTER, this.plan.help.serve)) this.serve(p, "staff");
          else if (p.waited >= this.patience()) this.stormOff(p);
          break;
        case "eating":
          p.timer -= dt;
          // With unli rice, guests halfway through their plate call for more.
          if (this.plan.help.unli && p.timer <= UNLI_CALL * this.plan.dayLength && p.timer + dt > UNLI_CALL * this.plan.dayLength) this.speak(p, "extraRice", 0.5);
          if (p.timer <= 0) this.askForBill(p);
          break;
        case "bill":
          if (!this.calm) p.waited += dt;
          this.ring(p.tableTag?.el, 1 - p.waited / Math.min(this.staffAfter(STAFF_BILL_AFTER, this.plan.help.serve), this.patience() * 1.3));
          if (p.waited >= this.staffAfter(STAFF_BILL_AFTER, this.plan.help.serve)) this.collect(p, "staff");
          // Tired of waiting for the bill: they head for the door. A guard makes sure they pay first.
          else if (p.waited >= this.patience() * 1.3) { if (this.plan.help.guard) { p.happy = false; this.collect(p, "staff"); } else this.stormOff(p); }
          break;
      }
      this.animate(p);
      this.tickEmote(p, dt);
    }
    const clearAfter = this.staffAfter(STAFF_CLEAR_AFTER, this.plan.help.clear);
    if (Number.isFinite(clearAfter)) for (const table of this.host.dueForStaff(this.clock, clearAfter)) this.clearTable(table, "staff");
    this.lineUpPlates();
    this.tickSpeech(dt);
    this.updateClearRings();
    this.parties = this.parties.filter((p) => {
      if (p.phase !== "leaving" || p.paths.some((path) => path.length)) return true;
      this.release(p);
      return false;
    });
  }

  // ---------- player taps ----------

  private tapParty(p: Party): void {
    if (p.phase !== "queued") return;
    if (this.selected === p) return this.select(undefined);
    this.select(p);
    this.onHost("select");
  }

  private tapTable(table: number): void {
    const p = this.selected;
    if (!p || p.phase !== "queued") return;
    if (!this.seatAt(p, table, "you")) { this.onHost("wrong"); return; }
    this.onHost("seat");
    this.speak(p, "seatedFast", 0.5);
  }

  private select(p: Party | undefined): void {
    this.selected?.tag?.el.classList.remove("selected");
    this.selected = p;
    p?.tag?.el.classList.add("selected");
    this.updateMarkers();
  }

  // ---------- seating and clearing ----------

  private seatAt(p: Party, table: number, by: Who): boolean {
    const layout = this.layout;
    if (!layout || table < 0 || !this.host.seat(p.id, p.members.length, table, by)) return false;
    if (this.selected === p) this.select(undefined);
    p.table = table;
    p.phase = "to-seat";
    if (by === "staff") this.onJob({ kind: "seat", at: this.tableCentre(table) });
    this.removeTag(p);
    const inside = v(layout.door.x, layout.door.z - 0.5);
    p.paths = this.seatsAt(table).slice(0, p.members.length).map((i) => {
      const seat = this.seats[i];
      if (!seat) return [inside];
      const side = seat.facing === 0 || seat.facing === Math.PI;
      return [inside, v(seat.x + (side ? 0.55 : 0), seat.z + (side ? 0 : 0.55)), v(seat.x, seat.z)];
    });
    this.updateMarkers();
    return true;
  }

  private clearTable(table: number, by: Who): void {
    if (!this.host.clear(table, by)) return;
    if (by === "staff") this.onJob({ kind: "clear", at: this.tableCentre(table) });
    this.clearTags.get(table)?.obj.removeFromParent();
    this.clearTags.delete(table);
    this.syncPlates();
    this.updateMarkers();
    if (by === "you") this.onHost("clear");
  }

  private firstWaiting(): Party | undefined {
    return this.parties.find((p) => p.phase === "queued" && !p.lost && this.host.bestTable(p.members.length) >= 0);
  }

  private seatsAt(table: number): number[] {
    return this.seats.flatMap((s, i) => (s.table === table ? [i] : []));
  }

  private tableCentre(table: number): THREE.Vector3 {
    const t = this.tables[table];
    return v(t?.x ?? 0, t?.z ?? 0);
  }

  // ---------- markers and tags ----------

  private rebuildMarkers(): void {
    for (const m of this.seatMarkers) m?.obj.removeFromParent();
    this.seatMarkers = this.host.tables.map((_, table) => {
      const m = button("seat-marker", `Seat here <small>${this.host.capacity(table)}</small>`, `Seat them at table ${table + 1}, ${this.host.capacity(table)} seats`, () => this.tapTable(table));
      m.obj.position.copy(this.tableCentre(table)).setY(1.05);
      this.markers.add(m.obj);
      return m;
    });
    for (const [table, tag] of this.clearTags) tag.obj.position.copy(this.tableCentre(table)).setY(1.3);
    this.updateMarkers();
  }

  /** "Seat here" shows on every table that fits the selected party. */
  private updateMarkers(): void {
    const size = this.selected?.members.length;
    this.seatMarkers.forEach((m, table) => { if (m) m.obj.visible = size !== undefined && this.host.fits(table, size); });
  }

  private addTag(p: Party): void {
    const n = p.members.length;
    const tag = button("party-tag", `<b>${n}</b><span>${n === 1 ? "guest" : "guests"}</span><i class="hearts" aria-hidden="true">♥♥♥</i>`, `Party of ${n} waiting. Tap, then tap a table`, () => this.tapParty(p));
    tag.obj.position.set(0, 1.95, 0);
    p.members[0]?.add(tag.obj);
    p.tag = tag;
  }

  private removeTag(p: Party): void {
    p.tag?.obj.removeFromParent();
    p.tag = undefined;
  }

  /** The three hearts empty over the group's whole patience; the tag turns yellow, then red and angry. */
  private updatePatience(p: Party): void {
    const left = Math.max(0, 1 - p.waited / this.patience());
    const el = p.tag?.el;
    if (!el) return;
    el.style.setProperty("--left", left.toFixed(3));
    el.classList.toggle("no-table", this.host.bestTable(p.members.length) < 0);
    el.classList.toggle("restless", left < 0.6 && left >= 0.3);
    el.classList.toggle("angry", left < 0.3);
  }

  /** Waited too long (in line, for an order, or for food): they leave angry and don't pay. */
  private stormOff(p: Party): void {
    // The Golden Spoon inspector's verdict is already decided by the rules; they wait patiently, notebook out.
    if (p.inspector) return;
    this.host.walkout(p.members.length);
    this.showEmote(p, false);
    this.speak(p, "leaveAngry", 1);
    this.onHost("walkout");
    this.sendHome(p, p.phase !== "queued");
  }

  private addClearTag(table: number): void {
    if (this.clearTags.has(table)) return;
    const tag = button("clear-tag", `<i class="req-ring" aria-hidden="true"></i><b aria-hidden="true">🧽</b><span>Clear</span>`, `Clear table ${table + 1}`, () => this.clearTable(table, "you"));
    tag.obj.position.copy(this.tableCentre(table)).setY(1.3);
    this.markers.add(tag.obj);
    this.clearTags.set(table, tag);
  }

  private updateClearRings(): void {
    const after = Math.min(this.staffAfter(STAFF_CLEAR_AFTER, this.plan?.help.clear ?? 0), this.t(STAFF_CLEAR_AFTER) * 2);
    this.host.tables.forEach((t, table) => {
      if (t.kind !== "dirty") return;
      this.clearTags.get(table)?.el.style.setProperty("--left", Math.max(0, 1 - (this.clock - t.since) / after).toFixed(3));
    });
  }

  /** Plates show while people eat and stay as dirty dishes until the table is cleared. */
  private syncPlates(): void {
    const show = new Set<number>();
    for (const p of this.parties) if (p.phase === "eating" && p.table !== undefined) for (const i of this.seatsAt(p.table).slice(0, p.members.length)) show.add(i);
    this.host.tables.forEach((t, table) => { if (t.kind === "dirty") for (const i of this.seatsAt(table)) show.add(i); });
    this.plates.forEach((plate, i) => { if (plate) plate.visible = show.has(i); });
  }

  // ---------- walking ----------

  private spawn(size: number, lost: boolean, happy: boolean, inspector = false): void {
    const layout = this.layout;
    if (!layout) return;
    const from = pickOne(this.rng, [layout.streetLeft, layout.streetRight]);
    const members = Array.from({ length: size }, (_, i) => {
      const person = inspector ? createPerson("inspector", 999) : this.pool.pop() ?? createPerson("diner", this.seed++);
      person.userData.inspector = inspector;
      person.position.set(from.x + i * 0.35 * Math.sign(-from.x || 1), 0, from.z + between(this.rng, -0.2, 0.2));
      person.scale.setScalar(1);
      person.visible = true;
      this.parent.add(person);
      return person;
    });
    const outside = v(layout.door.x, layout.door.z + 0.7);
    const p: Party = { id: this.nextId++, members, lost, happy, inspector, phase: "arriving", paths: members.map((_, i) => [v(outside.x - i * 0.3, outside.z + (i % 2) * 0.3)]), timer: 0, waited: 0 };
    this.parties.push(p);
  }

  private arrive(p: Party): void {
    if (p.phase === "arriving") {
      // A line that's already too long scares new groups off.
      if (!p.lost && this.parties.filter((x) => x.phase === "queued" && !x.lost).length >= MAX_LINE) {
        this.host.walkout(p.members.length);
        this.showEmote(p, false);
        this.sendHome(p, false);
        return;
      }
      p.phase = "queued";
      p.waited = 0;
      if (!p.lost) this.addTag(p);
    } else if (p.phase === "to-seat" && p.table !== undefined && this.plan) {
      this.seatsAt(p.table).slice(0, p.members.length).forEach((i, k) => {
        const seat = this.seats[i], m = p.members[k];
        if (!seat || !m) return;
        m.position.set(seat.x, 0, seat.z);
        m.rotation.y = seat.facing;
      });
      p.phase = "ordering";
      p.waited = 0;
      this.setTableTag(p, button("order-tag", `<i class="req-ring" aria-hidden="true"></i><b aria-hidden="true">📝</b><span>Order</span>${this.stubHtml(p)}`, `Take the order at table ${p.table + 1}${this.stubLabel(p)}`, () => this.takeOrder(p, "you")).el);
    }
  }

  // ---------- orders ----------

  private takeOrder(p: Party, by: Who): void {
    if (p.phase !== "ordering" || !this.plan) return;
    const menu = this.plan.menu.length ? this.plan.menu : (["adobo"] as const);
    // The special is three times as likely to be ordered.
    const special = this.plan.special;
    const pool = special && menu.includes(special) ? [...menu, special, special] : menu;
    p.dish = pickOne(this.rng, pool);
    this.host.record("order", by);
    this.onKitchen("order");
    if (by === "staff" && p.table !== undefined) this.onJob({ kind: "order", at: this.tableCentre(p.table) });
    p.phase = "cooking";
    p.timer = this.plan.cookSeconds;
    const chip = document.createElement("div");
    chip.className = "cook-chip";
    chip.innerHTML = `<i class="req-ring" aria-hidden="true"></i>${foodImg(p.dish, 32)}${this.stubHtml(p)}`;
    chip.setAttribute("aria-label", `Cooking ${getDish(p.dish).name}${this.stubLabel(p)}`);
    this.setTableTag(p, chip);
    if (by === "you") { this.onHost("order"); this.speak(p, "order", 1, { dish: getDish(p.dish).name }); }
  }

  /** The food is ready: a plate waits at the kitchen window until someone carries it out. */
  private plateUp(p: Party): void {
    if (!p.dish || p.table === undefined) return;
    p.phase = "ready";
    p.waited = 0;
    this.removeTableTag(p);
    const table = p.table;
    const tag = button("serve-tag", `<i class="req-ring" aria-hidden="true"></i>${foodImg(p.dish, 32)}<b>Serve</b><small>T${table + 1}</small>${this.stubHtml(p)}`, `Serve ${getDish(p.dish).name} to table ${table + 1}${this.stubLabel(p)}`, () => this.serve(p, "you"));
    this.markers.add(tag.obj);
    p.serveTag = tag;
    this.onHost("ready");
    this.onKitchen("ready");
  }

  private serve(p: Party, by: Who): void {
    if (p.phase !== "ready" || p.table === undefined || !this.plan) return;
    p.serveTag?.obj.removeFromParent();
    p.serveTag = undefined;
    this.host.record("serve", by);
    const pass = this.layout?.pass;
    if (by === "staff" && pass) this.onJob({ kind: "serve", from: v(pass.x, pass.z), at: this.tableCentre(p.table) });
    for (const i of this.seatsAt(p.table).slice(0, p.members.length)) this.plateDish(i, p.dish ?? "adobo");
    p.phase = "eating";
    p.timer = this.plan.dayLength * (p.inspector ? 0.2 : between(this.rng, 0.05, 0.08));
    this.syncPlates();
    if (by === "you") { this.onHost("serve"); this.speak(p, "served", 0.7); }
  }

  /** Done eating: they wave for the bill. */
  private askForBill(p: Party): void {
    if (p.table === undefined) return;
    p.phase = "bill";
    p.waited = 0;
    const table = p.table;
    this.setTableTag(p, button("bill-tag", `<i class="req-ring" aria-hidden="true"></i><b aria-hidden="true">💵</b><span>Bill</span>${this.stubHtml(p)}`, `Collect the bill at table ${table + 1}${this.stubLabel(p)}`, () => this.collect(p, "you")).el);
    this.speak(p, "billOut", 0.6);
    this.onHost("bill");
  }

  /** They pay, leave (smiling or not) and the dishes stay until someone clears them. */
  private collect(p: Party, by: Who): void {
    if (p.phase !== "bill" || p.table === undefined) return;
    this.host.record("bill", by);
    if (by === "staff") this.onJob({ kind: "order", at: this.tableCentre(p.table) });
    // Money lands in your cash the moment the bill is collected.
    this.onPay({ amount: this.bill(p), at: p.members[0]?.position.clone() ?? v(0, 0), happy: p.happy, inspector: p.inspector });
    this.showEmote(p, p.happy);
    this.speak(p, p.happy ? "leaveHappy" : "leaveAngry", 0.45);
    if (by === "you") this.onHost("paid");
    this.host.leave(p.table, this.clock);
    this.addClearTag(p.table);
    this.sendHome(p, true);
  }

  /** Ready plates line up along the kitchen window, oldest first. */
  private lineUpPlates(): void {
    const pass = this.layout?.pass;
    if (!pass) return;
    let k = 0;
    for (const p of this.parties) {
      if (p.phase !== "ready" || !p.serveTag) continue;
      p.serveTag.obj.position.set(pass.x - 0.9 + (k % 4) * 0.62, 1.6 + Math.floor(k / 4) * 0.55, pass.z + 0.1);
      k++;
    }
  }

  /** Pins one bubble over the party's table (the Order button, then the cooking dish). */
  private setTableTag(p: Party, el: HTMLElement): void {
    this.removeTableTag(p);
    const wrap = el.parentElement ?? document.createElement("div");
    if (!el.parentElement) wrap.append(el);
    const obj = new CSS2DObject(wrap);
    obj.position.copy(this.tableCentre(p.table ?? 0)).setY(1.35);
    this.markers.add(obj);
    p.tableTag = { obj, el };
  }

  private removeTableTag(p: Party): void {
    p.tableTag?.obj.removeFromParent();
    p.tableTag = undefined;
  }

  private ring(el: HTMLElement | undefined, left: number): void {
    el?.style.setProperty("--left", Math.max(0, Math.min(1, left)).toFixed(3));
  }

  // ---------- speech ----------

  /** A short speech bubble over the party; `chance` keeps the room from getting too chatty. */
  private speak(p: Party, kind: LineKind, chance: number, vars: Readonly<Record<string, string>> = {}): void {
    const leader = p.members[0];
    if (!leader || this.speech.length >= this.maxSpeech || this.rng() > chance) return;
    const el = document.createElement("div");
    el.className = "speech";
    el.textContent = say(kind, vars, this.rng);
    const wrap = document.createElement("div");
    wrap.append(el);
    const obj = new CSS2DObject(wrap);
    obj.position.copy(leader.position).setY(2.3);
    this.markers.add(obj);
    this.speech.push({ obj, life: SPEECH_SECONDS });
  }

  private tickSpeech(dt: number): void {
    this.speech = this.speech.filter((s) => {
      s.life -= dt;
      s.obj.position.y += dt * 0.15;
      if (s.life > 0) return true;
      s.obj.removeFromParent();
      return false;
    });
  }

  /**
   * Waiting parties line up outside along the front, a little apart, members huddled together; a long line
   * wraps into a second row. Only the first few show a tag, so the screen doesn't fill up with buttons.
   */
  private stand(p: Party, spot: number): void {
    const first = this.layout?.queue[0];
    if (!first) return;
    const perRow = 4, row = Math.floor(spot / perRow) % 2, col = spot % perRow;
    const x = first.x - col * 0.95, z = first.z + row * 1.05;
    if (p.tag) p.tag.obj.visible = spot < this.visibleTags;
    p.members.forEach((m, i) => {
      m.position.lerp(v(x - (i % 2) * 0.28, z + Math.floor(i / 2) * 0.3 + (i % 2) * 0.08), 0.12);
      m.position.y = 0;
      m.rotation.y = Math.PI;
    });
  }

  private sendHome(p: Party, fromSeat: boolean): void {
    const layout = this.layout;
    if (p.table !== undefined && p.phase !== "eating") this.host.release(p.table);
    if (p.phase === "eating" && p.table !== undefined && this.host.tables[p.table]?.kind === "taken") this.host.release(p.table);
    if (this.selected === p) this.select(undefined);
    this.removeTag(p);
    this.removeTableTag(p);
    p.serveTag?.obj.removeFromParent();
    p.serveTag = undefined;
    p.table = undefined;
    p.phase = "leaving";
    p.members.forEach((m) => { m.position.y = 0; });
    this.syncPlates();
    this.updateMarkers();
    if (!layout) { p.paths = p.members.map(() => []); return; }
    const exit = pickOne(this.rng, [layout.streetLeft, layout.streetRight]);
    p.paths = p.members.map((_, i) => [
      ...(fromSeat ? [v(layout.door.x, layout.door.z - 0.5)] : []),
      v(layout.door.x, layout.door.z + 0.7),
      v(exit.x + i * 0.3, exit.z),
    ]);
  }

  /** Moves every member along their path; true once all have arrived. */
  private walk(p: Party, dt: number): boolean {
    const step = WALK_SPEED * dt;
    p.members.forEach((m, i) => {
      const path = p.paths[i];
      const target = path?.[0];
      if (!path || !target) return;
      const pos = m.position;
      const dx = target.x - pos.x, dz = target.z - pos.z, dist = Math.hypot(dx, dz);
      if (dist <= step) { pos.set(target.x, 0, target.z); path.shift(); return; }
      pos.x += (dx / dist) * step;
      pos.z += (dz / dist) * step;
      m.rotation.y = Math.atan2(dx, dz);
    });
    return p.paths.every((path) => path.length === 0);
  }

  /** The party's numbered order stub as a little torn ticket on its tag. */
  private stubHtml(p: Party): string {
    const n = this.host.stubOf(p.id);
    return n === undefined ? "" : `<i class="stub" aria-hidden="true">#${String(n).padStart(2, "0")}</i>`;
  }

  private stubLabel(p: Party): string {
    const n = this.host.stubOf(p.id);
    return n === undefined ? "" : `, stub ${n}`;
  }

  private bill(p: Party): number { return p.lost ? 0 : (this.plan?.billEach ?? 0) * p.members.length; }

  private plateDish(seat: number, dish: DishId): void {
    this.dishAt.set(seat, dish);
    setPlateFood(this.plates[seat], dish);
  }

  /** Walking, waiting in line, sitting or eating, each guest a little out of step with the others. */
  private animate(p: Party): void {
    p.members.forEach((m, i) => {
      const t = this.clock + p.id * 1.7 + i * 0.9;
      switch (p.phase) {
        case "arriving": case "to-seat": case "leaving": pose(m, p.paths[i]?.length ? "walk" : "idle", t); return;
        case "queued": pose(m, "idle", t); return;
        case "eating": pose(m, "eat", t); return;
        default: pose(m, "sit", t);
      }
    });
  }

  /** Remodels everyone on screen after a quality change; new arrivals pick it up by themselves. */
  refreshModels(): void {
    for (const p of this.parties) for (const m of p.members) refreshPerson(m);
    for (const m of this.pool) refreshPerson(m);
  }

  private showEmote(p: Party, happy: boolean): void {
    const leader = p.members[0];
    if (!leader) return;
    const sprite = p.emote ?? new THREE.Sprite(happy ? this.happyFace : this.angryFace);
    sprite.material = happy ? this.happyFace : this.angryFace;
    sprite.scale.setScalar(0.42);
    sprite.position.set(0, 1.45, 0);
    sprite.visible = true;
    sprite.userData.life = EMOTE_SECONDS;
    leader.add(sprite);
    p.emote = sprite;
  }

  private tickEmote(p: Party, dt: number): void {
    const e = p.emote;
    if (!e?.visible) return;
    const life = (e.userData.life as number) - dt;
    e.userData.life = life;
    e.position.y = 1.45 + (EMOTE_SECONDS - life) * 0.15;
    if (life <= 0) e.visible = false;
  }

  private release(p: Party): void {
    if (p.emote) p.emote.visible = false;
    this.removeTag(p);
    for (const m of p.members) {
      m.visible = false;
      this.parent.remove(m);
      if (!m.userData.inspector) this.pool.push(m);
    }
  }
}
