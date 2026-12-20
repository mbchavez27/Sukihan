import * as THREE from "three";
import { between, pickOne, type Rng } from "@/lib/rng";
import { rushTime } from "@/features/restaurant";
import type { Layout, Seat } from "../domain/layout";
import { createPerson, sit } from "../models/people";

/** What the day looks like on screen. Counts are already scaled down for very busy days. */
export interface CrowdPlan {
  readonly served: number;
  readonly lost: number;
  /** Money each on-screen diner pays, so the sum matches the day's revenue. */
  readonly billEach: number;
  /** 0..1 chance a diner leaves smiling. */
  readonly happyChance: number;
  /** Length of the business day in game seconds. */
  readonly dayLength: number;
  /** A Golden Spoon inspector eats here today; `pleased` decides their face on the way out. */
  readonly inspector?: { readonly pleased: boolean };
}

export interface Payment { readonly amount: number; readonly at: THREE.Vector3; readonly happy: boolean; readonly inspector: boolean }

type Phase = "arriving" | "queued" | "to-seat" | "eating" | "leaving";
interface Agent {
  readonly person: THREE.Group;
  readonly lost: boolean;
  readonly bill: number;
  readonly happy: boolean;
  phase: Phase;
  path: THREE.Vector3[];
  seat?: number;
  timer: number;
  emote?: THREE.Sprite;
}

const WALK_SPEED = 3.2;
const GIVE_UP_AFTER = 2.5;
const EMOTE_SECONDS = 1.6;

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

/**
 * Customers as little walkers: they come from the street, wait if it's full, sit, eat,
 * pay and leave, smiling or not. People who give up stand in line, frown and walk off.
 */
export class CustomerFlow {
  private readonly happyFace = faceTexture("#9be07f", true);
  private readonly angryFace = faceTexture("#ff8a7a", false);
  private readonly pool: THREE.Group[] = [];
  private agents: Agent[] = [];
  private arrivals: Array<{ at: number; lost: boolean; happy: boolean; inspector?: boolean }> = [];
  private seats: ReadonlyArray<Seat> = [];
  private taken: boolean[] = [];
  private plates: ReadonlyArray<THREE.Object3D | undefined> = [];
  private layout?: Layout;
  private clock = 0;
  private plan?: CrowdPlan;
  private seed = 0;

  constructor(private readonly parent: THREE.Group, private readonly rng: Rng) {}

  /** Seats and plates for the current tables. Diners already seated at removed seats get up and leave. */
  setSeats(layout: Layout, seats: ReadonlyArray<Seat>, plates: ReadonlyArray<THREE.Object3D | undefined>): void {
    const relayout = layout !== this.layout;
    this.layout = layout;
    this.seats = seats;
    this.plates = plates;
    this.taken = seats.map((_, i) => this.agents.some((a) => a.seat === i && (a.phase === "eating" || a.phase === "to-seat")) && !relayout);
    if (relayout) for (const a of this.agents) if (a.phase === "eating" || a.phase === "to-seat" || a.phase === "queued") this.sendHome(a, a.phase === "eating");
    plates.forEach((p, i) => { if (p) p.visible = this.agents.some((a) => a.seat === i && a.phase === "eating"); });
  }

  startDay(plan: CrowdPlan): void {
    this.plan = plan;
    this.clock = 0;
    // People come in two waves, lunch and dinner, like a real restaurant. Nobody new after ~8:30 PM.
    const when = () => Math.min(rushTime(this.rng), 0.82) * plan.dayLength;
    this.arrivals = [
      ...Array.from({ length: plan.served }, () => ({ at: when(), lost: false, happy: this.rng() < plan.happyChance })),
      ...Array.from({ length: plan.lost }, () => ({ at: when(), lost: true, happy: false })),
      ...(plan.inspector ? [{ at: plan.dayLength * 0.12, lost: false, happy: plan.inspector.pleased, inspector: true }] : []),
    ].sort((a, b) => a.at - b.at);
  }

  /** Pays everyone still inside at closing time and returns the total. */
  closeUp(): number {
    let total = 0;
    for (const a of this.agents) if (!a.lost && a.phase !== "leaving") { total += a.bill; this.sendHome(a, false); }
    this.arrivals = [];
    return total;
  }

  get busySeats(): ReadonlyArray<number> { return this.taken.flatMap((t, i) => (t ? [i] : [])); }

  update(dt: number, payments: Payment[]): void {
    if (!this.layout) return;
    this.clock += dt;
    while (this.arrivals[0] && this.arrivals[0].at <= this.clock) {
      const a = this.arrivals.shift();
      if (a) this.spawn(a.lost, a.happy, a.inspector);
    }
    let queueIndex = 0;
    for (const a of this.agents) {
      switch (a.phase) {
        case "arriving":
        case "to-seat":
        case "leaving":
          if (this.walk(a, dt)) this.arrive(a);
          break;
        case "queued": {
          const slot = this.layout.queue[Math.min(queueIndex++, this.layout.queue.length - 1)];
          if (slot) a.person.position.lerp(new THREE.Vector3(slot.x, 0, slot.z), 0.1);
          a.timer += dt;
          if (a.lost && a.timer > GIVE_UP_AFTER) { this.showEmote(a, false); this.sendHome(a, false); }
          else if (!a.lost) this.trySeat(a);
          break;
        }
        case "eating":
          a.timer -= dt;
          this.bobHead(a.person, a.timer);
          if (a.timer <= 0) {
            payments.push({ amount: a.bill, at: a.person.position.clone(), happy: a.happy, inspector: !!a.person.userData.inspector });
            this.showEmote(a, a.happy);
            this.sendHome(a, true);
          }
          break;
      }
      this.tickEmote(a, dt);
    }
    this.agents = this.agents.filter((a) => {
      if (a.phase !== "leaving" || a.path.length) return true;
      this.release(a);
      return false;
    });
  }

  private spawn(lost: boolean, happy: boolean, inspector = false): void {
    const layout = this.layout;
    if (!layout || !this.plan) return;
    const person = inspector ? createPerson("inspector", 999) : this.pool.pop() ?? createPerson("diner", this.seed++);
    person.userData.inspector = inspector;
    const from = pickOne(this.rng, [layout.streetLeft, layout.streetRight]);
    person.position.set(from.x, 0, from.z + between(this.rng, -0.2, 0.2));
    person.scale.setScalar(1);
    person.visible = true;
    this.parent.add(person);
    const outside = new THREE.Vector3(layout.door.x, 0, layout.door.z + 0.7);
    this.agents.push({ person, lost, happy, bill: lost ? 0 : this.plan.billEach, phase: "arriving", path: [outside], timer: 0 });
  }

  private arrive(a: Agent): void {
    if (a.phase === "arriving") {
      a.phase = "queued";
      a.timer = 0;
      if (!a.lost) this.trySeat(a);
    } else if (a.phase === "to-seat" && a.seat !== undefined) {
      const seat = this.seats[a.seat];
      if (!seat || !this.plan) { this.sendHome(a, false); return; }
      sit(a.person).position.set(seat.x, 0, seat.z);
      a.person.rotation.y = seat.facing;
      a.phase = "eating";
      a.timer = this.plan.dayLength * (a.person.userData.inspector ? 0.3 : between(this.rng, 0.1, 0.16));
      const plate = this.plates[a.seat];
      if (plate) plate.visible = true;
    }
  }

  private trySeat(a: Agent): void {
    const layout = this.layout;
    // First in line goes first.
    const first = this.agents.find((x) => x.phase === "queued" && !x.lost);
    if (!layout || first !== a) return;
    const free = this.taken.findIndex((t) => !t);
    if (free < 0) return;
    const seat = this.seats[free];
    if (!seat) return;
    this.taken[free] = true;
    a.seat = free;
    a.phase = "to-seat";
    const inside = new THREE.Vector3(layout.door.x, 0, layout.door.z - 0.5);
    const aisle = new THREE.Vector3(seat.x + (seat.facing === 0 || seat.facing === Math.PI ? 0.55 : 0), 0, seat.z + (seat.facing === 0 || seat.facing === Math.PI ? 0 : 0.55));
    a.path = [inside, aisle, new THREE.Vector3(seat.x, 0, seat.z)];
  }

  private sendHome(a: Agent, fromSeat: boolean): void {
    const layout = this.layout;
    if (a.seat !== undefined) {
      this.taken[a.seat] = false;
      const plate = this.plates[a.seat];
      if (plate) plate.visible = false;
      a.seat = undefined;
    }
    a.person.position.y = 0;
    a.phase = "leaving";
    if (!layout) { a.path = []; return; }
    const exit = pickOne(this.rng, [layout.streetLeft, layout.streetRight]);
    a.path = [
      ...(fromSeat ? [new THREE.Vector3(layout.door.x, 0, layout.door.z - 0.5)] : []),
      new THREE.Vector3(layout.door.x, 0, layout.door.z + 0.7),
      new THREE.Vector3(exit.x, 0, exit.z),
    ];
  }

  /** Moves along the path; true when the last point is reached. */
  private walk(a: Agent, dt: number): boolean {
    const target = a.path[0];
    if (!target) return true;
    const p = a.person.position;
    const dx = target.x - p.x, dz = target.z - p.z, dist = Math.hypot(dx, dz);
    const step = WALK_SPEED * dt;
    if (dist <= step) {
      p.set(target.x, 0, target.z);
      a.path.shift();
      return a.path.length === 0;
    }
    p.x += (dx / dist) * step;
    p.z += (dz / dist) * step;
    p.y = Math.abs(Math.sin(this.clock * 12 + a.bill)) * 0.05;
    a.person.rotation.y = Math.atan2(dx, dz);
    return false;
  }

  private bobHead(person: THREE.Group, t: number): void {
    const head = person.userData.head as THREE.Object3D | undefined;
    if (head) head.position.y = 0.92 + Math.max(0, Math.sin(t * 6)) * 0.035;
  }

  private showEmote(a: Agent, happy: boolean): void {
    const sprite = a.emote ?? new THREE.Sprite(happy ? this.happyFace : this.angryFace);
    sprite.material = happy ? this.happyFace : this.angryFace;
    sprite.scale.setScalar(0.42);
    sprite.position.set(0, 1.45, 0);
    sprite.visible = true;
    sprite.userData.life = EMOTE_SECONDS;
    a.person.add(sprite);
    a.emote = sprite;
  }

  private tickEmote(a: Agent, dt: number): void {
    const e = a.emote;
    if (!e?.visible) return;
    const life = (e.userData.life as number) - dt;
    e.userData.life = life;
    e.position.y = 1.45 + (EMOTE_SECONDS - life) * 0.15;
    if (life <= 0) e.visible = false;
  }

  private release(a: Agent): void {
    if (a.emote) a.emote.visible = false;
    a.person.visible = false;
    this.parent.remove(a.person);
    if (!a.person.userData.inspector) this.pool.push(a.person);
  }
}
