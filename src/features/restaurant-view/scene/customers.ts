import * as THREE from "three";
import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { between, pickOne, pickWeighted, type Rng } from "@/lib/rng";
import { rushTime } from "@/features/restaurant";
import { HostStand, type HostStats, type Who } from "../domain/host-stand";
import { tableSeats, type Layout, type Seat } from "../domain/layout";
import { createPerson, sit } from "../models/people";

/** What the day looks like on screen. Counts are already scaled down for very busy days. */
export interface CrowdPlan {
  readonly served: number;
  readonly lost: number;
  /** Money each on-screen diner pays, so the sum matches the day's revenue. */
  readonly billEach: number;
  /** 0..1 chance a party leaves smiling. */
  readonly happyChance: number;
  /** Length of the business day in game seconds. */
  readonly dayLength: number;
  /** Game seconds before your staff clear a dirty table on their own (fewer with more cleaners). */
  readonly staffClearAfter: number;
  /** A Golden Spoon inspector eats here today; `pleased` decides their face on the way out. */
  readonly inspector?: { readonly pleased: boolean };
}

export interface Payment { readonly amount: number; readonly at: THREE.Vector3; readonly happy: boolean; readonly inspector: boolean }

/** Host-stand moments the controller turns into sounds. */
export type HostEvent = "select" | "seat" | "clear" | "wrong";

type Phase = "arriving" | "queued" | "to-seat" | "eating" | "leaving";

interface Party {
  readonly id: number;
  readonly members: THREE.Group[];
  readonly lost: boolean;
  readonly happy: boolean;
  readonly inspector: boolean;
  phase: Phase;
  /** One path per member; a party moves on once everyone has arrived. */
  paths: THREE.Vector3[][];
  table?: number;
  timer: number;
  waited: number;
  tag?: { obj: CSS2DObject; el: HTMLButtonElement };
  emote?: THREE.Sprite;
}

const WALK_SPEED = 3.2;
const GIVE_UP_AFTER = 2.5;
const EMOTE_SECONDS = 1.6;
/** Game seconds a party waits at the door before a server seats them for you. */
export const STAFF_SEAT_AFTER = 7;
/** Waiting parties that show a tappable tag; the rest of the line waits its turn. */
const VISIBLE_TAGS = 4;
/** [weight, size]: mostly pairs, some solo diners and barkadas of four. */
const PARTY_SIZES: ReadonlyArray<readonly [number, number]> = [[0.22, 1], [0.42, 2], [0.14, 3], [0.22, 4]];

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
  private parties: Party[] = [];
  private arrivals: Array<{ at: number; size: number; lost: boolean; happy: boolean; inspector?: boolean }> = [];
  private seats: ReadonlyArray<Seat> = [];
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

  constructor(private readonly parent: THREE.Group, private readonly rng: Rng, private readonly onHost: (e: HostEvent) => void = () => {}) {
    parent.add(this.markers);
  }

  get hostStats(): HostStats { return this.host.stats; }

  /** Seats indexes with someone sitting (or walking) to them; servers and requests aim here. */
  get busySeats(): ReadonlyArray<number> {
    return this.parties.flatMap((p) => (p.table !== undefined && (p.phase === "eating" || p.phase === "to-seat") ? this.seatsAt(p.table).slice(0, p.members.length) : []));
  }

  /** Seats and plates for the current tables. On a move to a new place, everyone inside goes home. */
  setSeats(layout: Layout, seats: ReadonlyArray<Seat>, plates: ReadonlyArray<THREE.Object3D | undefined>): void {
    const relayout = layout !== this.layout;
    this.layout = layout;
    this.seats = seats;
    this.plates = plates;
    const tables = new Set(seats.map((s) => s.table)).size;
    const caps = Array.from({ length: tables }, (_, i) => tableSeats(layout, i));
    if (relayout) {
      for (const p of this.parties) if (p.phase !== "leaving") this.sendHome(p, false);
      this.host = new HostStand(caps);
    } else this.host.resize(caps);
    this.rebuildMarkers();
    this.syncPlates();
  }

  startDay(plan: CrowdPlan): void {
    this.plan = plan;
    this.clock = 0;
    this.host.reset();
    for (const t of this.clearTags.values()) t.obj.removeFromParent();
    this.clearTags.clear();
    this.syncPlates();
    // People come in two waves, lunch and dinner. Nobody new after ~8:30 PM.
    const when = () => Math.min(rushTime(this.rng), 0.82) * plan.dayLength;
    const group = (people: number, lost: boolean) => {
      const out: Array<{ at: number; size: number; lost: boolean; happy: boolean }> = [];
      for (let left = people; left > 0;) {
        const size = Math.min(left, pickWeighted(this.rng, PARTY_SIZES) ?? 2);
        out.push({ at: when(), size, lost, happy: !lost && this.rng() < plan.happyChance });
        left -= size;
      }
      return out;
    };
    this.arrivals = [
      ...group(plan.served, false),
      ...group(plan.lost, true),
      ...(plan.inspector ? [{ at: plan.dayLength * 0.12, size: 1, lost: false, happy: plan.inspector.pleased, inspector: true }] : []),
    ].sort((a, b) => a.at - b.at);
  }

  /** Pays everyone still eating at closing time and returns the total. */
  closeUp(): number {
    let total = 0;
    for (const p of this.parties) {
      if (p.lost || p.phase === "leaving") continue;
      if (p.phase === "eating" || p.phase === "to-seat") total += this.bill(p);
      this.sendHome(p, p.phase === "eating");
    }
    this.select(undefined);
    this.arrivals = [];
    return total;
  }

  update(dt: number, payments: Payment[]): void {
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
          p.waited += dt;
          if (p.lost) { if (p.waited > GIVE_UP_AFTER) { this.showEmote(p, false); this.sendHome(p, false); } break; }
          this.updatePatience(p);
          // First in line gets seated by staff once they've waited long enough.
          if (p.waited >= STAFF_SEAT_AFTER && this.firstWaiting() === p) this.seatAt(p, this.host.bestTable(p.members.length), "staff");
          break;
        case "eating":
          p.timer -= dt;
          p.members.forEach((m, i) => this.bobHead(m, p.timer + i));
          if (p.timer <= 0) {
            payments.push({ amount: this.bill(p), at: p.members[0]?.position.clone() ?? v(0, 0), happy: p.happy, inspector: p.inspector });
            this.showEmote(p, p.happy);
            if (p.table !== undefined) { this.host.leave(p.table, this.clock); this.addClearTag(p.table); }
            this.sendHome(p, true);
          }
          break;
      }
      this.tickEmote(p, dt);
    }
    for (const table of this.host.dueForStaff(this.clock, this.plan.staffClearAfter)) this.clearTable(table, "staff");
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
    const t = this.layout?.tableSlots[table];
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
    const tag = button("party-tag", `<i class="req-ring" aria-hidden="true"></i><b>${n}</b><span>${n === 1 ? "guest" : "guests"}</span>`, `Party of ${n} waiting. Tap, then tap a table`, () => this.tapParty(p));
    tag.obj.position.set(0, 1.95, 0);
    p.members[0]?.add(tag.obj);
    p.tag = tag;
  }

  private removeTag(p: Party): void {
    p.tag?.obj.removeFromParent();
    p.tag = undefined;
  }

  private updatePatience(p: Party): void {
    const left = Math.max(0, 1 - p.waited / STAFF_SEAT_AFTER);
    p.tag?.el.style.setProperty("--left", left.toFixed(3));
    p.tag?.el.classList.toggle("no-table", this.host.bestTable(p.members.length) < 0);
  }

  private addClearTag(table: number): void {
    if (this.clearTags.has(table)) return;
    const tag = button("clear-tag", `<i class="req-ring" aria-hidden="true"></i><b>Clear</b>`, `Clear table ${table + 1}`, () => this.clearTable(table, "you"));
    tag.obj.position.copy(this.tableCentre(table)).setY(1.3);
    this.markers.add(tag.obj);
    this.clearTags.set(table, tag);
  }

  private updateClearRings(): void {
    const after = this.plan?.staffClearAfter ?? 1;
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
      p.phase = "queued";
      p.waited = 0;
      if (!p.lost) this.addTag(p);
    } else if (p.phase === "to-seat" && p.table !== undefined && this.plan) {
      this.seatsAt(p.table).slice(0, p.members.length).forEach((i, k) => {
        const seat = this.seats[i], m = p.members[k];
        if (!seat || !m) return;
        sit(m).position.set(seat.x, 0, seat.z);
        m.rotation.y = seat.facing;
      });
      p.phase = "eating";
      p.timer = this.plan.dayLength * (p.inspector ? 0.3 : between(this.rng, 0.1, 0.16));
      this.syncPlates();
    }
  }

  /**
   * Waiting parties line up outside along the front, a little apart, members huddled together; a long line
   * wraps into a second row. Only the first few show a tag, so the screen doesn't fill up with buttons.
   */
  private stand(p: Party, spot: number): void {
    const first = this.layout?.queue[0];
    if (!first) return;
    const perRow = 6, row = Math.floor(spot / perRow) % 2, col = spot % perRow;
    const x = first.x - col * 0.85, z = first.z + row * 1.0;
    if (p.tag) p.tag.obj.visible = spot < VISIBLE_TAGS;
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
      pos.y = Math.abs(Math.sin(this.clock * 12 + i + p.id)) * 0.05;
      m.rotation.y = Math.atan2(dx, dz);
    });
    return p.paths.every((path) => path.length === 0);
  }

  private bill(p: Party): number { return p.lost ? 0 : (this.plan?.billEach ?? 0) * p.members.length; }

  private bobHead(person: THREE.Group, t: number): void {
    const head = person.userData.head as THREE.Object3D | undefined;
    if (head) head.position.y = 0.92 + Math.max(0, Math.sin(t * 6)) * 0.035;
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
