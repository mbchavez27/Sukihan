import { clamp } from "@/lib/format";
import type { Rng } from "@/lib/rng";
import type { DayResult, GameState, ServiceReport } from "../state/game-state";

/** Things that need the manager's attention during service. Staff don't handle these; the player taps them. */
export type RequestKind = "complaint" | "spill" | "tip" | "order-up" | "fire" | "vip";

export interface ServiceRequest {
  readonly id: number;
  readonly kind: RequestKind;
  /** When it pops up, as a fraction of the business day. */
  readonly at: number;
}

export interface RequestInfo {
  readonly title: string;
  readonly action: string;
  /** Game seconds the player has to respond. */
  readonly seconds: number;
  readonly good: boolean;
}

export const REQUEST_INFO: Readonly<Record<RequestKind, RequestInfo>> = {
  complaint: { title: "Complaint!", action: "Say sorry, free halo-halo", seconds: 7, good: false },
  spill: { title: "Spill!", action: "Mop it up", seconds: 7, good: false },
  tip: { title: "Happy guest", action: "Thank them for the tip", seconds: 6, good: true },
  "order-up": { title: "Order up!", action: "Run the plates", seconds: 6, good: false },
  fire: { title: "Kitchen fire!", action: "Put it out", seconds: 5, good: false },
  vip: { title: "VIP at the door", action: "Greet them", seconds: 7, good: true },
};

const MAX_REQUESTS = 18;

/** Lunch around noon and dinner around 6 PM (a day runs 10 AM to 10 PM), with walk-ins all day. */
export function rushTime(rng: Rng): number {
  const r = rng();
  const centre = r < 0.42 ? 0.17 : r < 0.82 ? 0.68 : 0.03 + rng() * 0.8;
  const spread = (rng() + rng() + rng() - 1.5) * 0.1;
  return clamp(centre + spread, 0.02, 0.88);
}

/** Works out the day's requests at opening time. More customers and weaker spots mean more of them. */
export function planRequests(s: GameState, day: DayResult, rng: Rng): ServiceRequest[] {
  const n = day.served;
  const counts: Array<[RequestKind, number]> = [
    ["complaint", Math.round(n * (1 - day.mood.taste) * 0.045 + rng() * 0.6)],
    ["spill", Math.round(n * 0.025 * (1.3 - s.cleanliness) + rng() * 0.5)],
    ["tip", Math.round(n * 0.05 * (s.rating / 5) + rng() * 0.8)],
    ["order-up", Math.round(n * 0.06 * (1 - day.mood.service) + rng() * 0.5)],
    ["fire", rng() < (s.gearLevel === 0 ? 0.14 : 0.08) && n > 0 ? 1 : 0],
    ["vip", s.fame > 40 && rng() < 0.14 ? 1 : 0],
  ];
  const list = counts.flatMap(([kind, c]) => Array.from({ length: c }, () => ({ kind, at: rushTime(rng) })));
  // Keep the day playable: shuffle and trim to a cap, then sort by time.
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j] as typeof list[number], list[i] as typeof list[number]]; }
  return list.slice(0, MAX_REQUESTS).sort((a, b) => a.at - b.at).map((r, id) => ({ ...r, id }));
}

/** What handling (or ignoring) each request did to the day. Pure: the caller books it. */
export function settleRequests(s: GameState, day: DayResult, requests: ReadonlyArray<ServiceRequest>, handled: ReadonlySet<number>): ServiceReport {
  let tips = 0, comps = 0, repairs = 0, walkouts = 0, stars = 0, fame = 0, cleanliness = 0;
  for (const r of requests) {
    const ok = handled.has(r.id);
    switch (r.kind) {
      case "complaint":
        if (ok) { comps += Math.round(day.avgBill * 0.5); stars += 0.01; } else { walkouts += 1; stars -= 0.05; fame -= 1; }
        break;
      case "spill":
        if (!ok) { cleanliness -= 0.06; stars -= 0.015; }
        break;
      case "tip":
        if (ok) tips += Math.round(day.avgBill * (0.2 + s.rating * 0.08));
        break;
      case "order-up":
        stars += ok ? 0.015 : -0.025;
        break;
      case "fire":
        if (!ok) { repairs += 2500 * (s.stage + 1); stars -= 0.08; }
        break;
      case "vip":
        if (ok) { fame += 10; tips += day.avgBill * 3; } else { fame -= 4; stars -= 0.02; }
        break;
    }
  }
  const count = requests.filter((r) => handled.has(r.id)).length;
  return { handled: count, missed: requests.length - count, tips, comps, repairs, walkouts, refunds: walkouts * day.avgBill, stars, fame, cleanliness, seatedByYou: 0, seatedByStaff: 0, clearedByYou: 0, orderedByYou: 0, servedByYou: 0 };
}

export interface Hosting {
  readonly seatedByYou: number;
  readonly seatedByStaff: number;
  readonly clearedByYou: number;
  readonly orderedByYou: number;
  readonly servedByYou: number;
  /** Bills you collected yourself: a quick, friendly checkout earns a little extra tip. */
  readonly billedByYou?: number;
  /** Guests who gave up on a slow or too-long line; they don't pay and they grumble. */
  readonly walkedOut?: number;
}

/**
 * Diner Dash on the floor. Seating people, taking their orders and serving the plates yourself is faster than
 * waiting for staff, so guests are happier and tip; clearing tables yourself keeps the place tidy.
 * Leaving it all to staff costs a few stars.
 */
export function addHosting(r: ServiceReport, h: Hosting, day: DayResult): ServiceReport {
  const { walkedOut = 0, ...floor } = h;
  const billedByYou = h.billedByYou ?? 0;
  const angry = walkedOut > 0
    ? { walkouts: r.walkouts + walkedOut, refunds: r.refunds + walkedOut * day.avgBill, stars: r.stars - Math.min(0.2, walkedOut * 0.012), fame: r.fame - Math.min(10, walkedOut * 0.3) }
    : {};
  r = { ...r, ...angry };
  const parties = h.seatedByYou + h.seatedByStaff;
  if (parties === 0) return { ...r, ...floor };
  // Seating, taking orders and serving: the share of that floor work you did yourself.
  const share = (h.seatedByYou + h.orderedByYou + h.servedByYou) / (parties * 3);
  return {
    ...r, ...floor,
    tips: r.tips + Math.round((h.seatedByYou * 0.06 + h.orderedByYou * 0.03 + h.servedByYou * 0.05 + billedByYou * 0.03) * day.avgBill),
    stars: r.stars + 0.05 * (share - 0.4),
    cleanliness: r.cleanliness + Math.min(0.1, h.clearedByYou * 0.004),
  };
}

/** For tests and the balance bot: a player who catches a share of requests. */
export function autoHandle(requests: ReadonlyArray<ServiceRequest>, rate: number, rng: Rng): Set<number> {
  return new Set(requests.filter(() => rng() < rate).map((r) => r.id));
}

/** Net money the service report adds to the day (can be negative). */
export const serviceMoney = (r: ServiceReport): number => r.tips - r.comps - r.repairs - r.refunds;
