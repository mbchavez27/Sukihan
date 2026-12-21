import { chefTaste, workingStoves } from "./chefs.domain";
import { getDish, type DishId } from "@/features/game-data";
import { clamp } from "@/lib/format";
import type { GameState, Limit, Mood } from "../state/game-state";
import { getDecor } from "./decor";
import { stageOf } from "./stages";
import { getUpgrade } from "./upgrades.domain";

export const SEATS_PER_TABLE = 4;
/** How many times a seat fills in a day. */
export const SEAT_TURNS = 8;
export const MEALS_PER_STOVE = 48;
/** The owner can serve a few tables alone; servers do the rest. */
export const OWNER_SERVICE = 24;
export const MEALS_PER_SERVER = 72;
/** A day runs 10 AM to 9 PM with a lunch and a dinner rush, so more people come than in a short shift. */
export const DEMAND_SCALE = 1.6;
/** Customers order rice and drinks too, so the bill beats the dish price. */
export const BILL_MARKUP = 1.25;
/** All the rice you can eat makes every plate feel more generous. */
export const UNLI_TASTE = 0.04;

export const WAGES = { helperCook: 400, server: 500, cleaner: 400, headChef: 1500, sommelier: 1200 } as const;
/** Premium ingredients cost this much more per plate. */
export const PREMIUM_COST_FACTOR = 1.25;

export interface Capacity {
  readonly seats: number;
  readonly kitchen: number;
  readonly service: number;
}

export function capacity(s: GameState): Capacity {
  return {
    seats: s.tables * SEATS_PER_TABLE * SEAT_TURNS,
    kitchen: Math.round(workingStoves(s) * MEALS_PER_STOVE * (1 + 0.15 * s.gearLevel)),
    service: OWNER_SERVICE + s.servers * MEALS_PER_SERVER,
  };
}

/** Which part of the restaurant runs out first. */
export function tightestLimit(c: Capacity): Exclude<Limit, "none"> {
  if (c.seats <= c.kitchen && c.seats <= c.service) return "seats";
  return c.kitchen <= c.service ? "kitchen" : "service";
}

export const maxServed = (c: Capacity): number => Math.min(c.seats, c.kitchen, c.service);

export function menuAverages(s: GameState): { price: number; cost: number; appeal: number } {
  const dishes = s.dishes.map(getDish);
  const n = Math.max(1, dishes.length);
  return {
    price: dishes.reduce((a, d) => a + d.price, 0) / n,
    cost: (dishes.reduce((a, d) => a + d.cost, 0) / n) * (s.premiumIngredients ? PREMIUM_COST_FACTOR : 1),
    appeal: dishes.reduce((a, d) => a + d.appeal, 0) / n,
  };
}

/** What one plate of a dish earns after ingredients. */
export const dishProfit = (s: GameState, id: DishId): number => {
  const d = getDish(id);
  return Math.round(d.price - d.cost * (s.premiumIngredients ? PREMIUM_COST_FACTOR : 1));
};

export const averageBill = (s: GameState): number => Math.round(menuAverages(s).price * BILL_MARKUP * (s.upgrades.includes("qr") ? 1.04 : 1));

export function dailyWages(s: GameState): number {
  return (s.stoves - 1) * WAGES.helperCook + s.servers * WAGES.server + s.cleaners * WAGES.cleaner + (s.headChef ? WAGES.headChef : 0) + (s.sommelier ? WAGES.sommelier : 0)
    + s.upgrades.reduce((sum, id) => sum + getUpgrade(id).dailyCost, 0);
}

export const decorPoints = (s: GameState): number => s.decor.reduce((sum, id) => sum + getDecor(id).points, 0) + (s.upgrades.includes("karaoke") ? 3 : 0);

export function tasteScore(s: GameState): number {
  const variety = Math.min(0.15, Math.max(0, s.dishes.length - 3) * 0.03);
  return clamp(0.35 + (menuAverages(s).appeal - 0.97) * 1.2 + s.gearLevel * 0.1 + (s.headChef ? 0.15 : 0) + (s.premiumIngredients ? 0.1 : 0) + (s.upgrades.includes("unli") ? UNLI_TASTE : 0) + variety + chefTaste(s), 0, 1);
}

/** How the five mood parts come out for a day with this many customers. */
export function moodFor(s: GameState, served: number, demand: number): Mood {
  const c = capacity(s);
  const headroom = Math.min(1, c.service / Math.max(1, served * 1.5));
  return {
    taste: tasteScore(s),
    service: clamp((0.3 + 0.7 * headroom) * (s.servers === 0 ? 0.75 : 1) * (s.sommelier ? 1 : 0.95) + (s.sommelier ? 0.05 : 0), 0, 1),
    cleanliness: s.cleanliness,
    ambience: clamp(decorPoints(s) / stageOf(s.stage).ambienceNeeded, 0, 1),
    // Served guests mind a long line, but only gently: a full house is also a good sign.
    waiting: served ? clamp(1.15 - 0.15 * (demand / served), 0, 1) : 1,
  };
}

/** Star rating a day with this mood is heading toward. */
export const moodStars = (m: Mood): number => 5 * (0.3 * m.taste + 0.2 * m.service + 0.2 * m.cleanliness + 0.15 * m.ambience + 0.15 * m.waiting);

/** Expected customers who want to eat here today, before the random wobble. */
export const expectedDemand = (s: GameState): number => (8 + s.fame) * (0.5 + s.rating / 5) * DEMAND_SCALE;
