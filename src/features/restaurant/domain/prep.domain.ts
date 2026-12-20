import { getDish, type DishId } from "@/features/game-data";
import { pickOne, type Rng } from "@/lib/rng";
import type { GameState, Market, Mishap, PriceLevel } from "../state/game-state";
import { capacity, expectedDemand, maxServed } from "./restaurant.domain";

/** The morning plan: how many plates to cook, and which dish to push on the chalkboard. */
export interface Prep {
  readonly plates: number;
  readonly special?: DishId;
  /** Palengke ingredients are fresher and cheaper, but there's only so much each morning. */
  readonly market?: Market;
  readonly price?: PriceLevel;
}

/** What each price level does to the bill and to how many people come. */
export const PRICE_LEVELS: Readonly<Record<PriceLevel, { readonly label: string; readonly bill: number; readonly demand: number; readonly blurb: string }>> = {
  mura: { label: "Mura", bill: 0.85, demand: 1.15, blurb: "15% cheaper, more people come" },
  sakto: { label: "Sakto", bill: 1, demand: 1, blurb: "Normal prices" },
  mahal: { label: "Mahal", bill: 1.2, demand: 0.82, blurb: "20% pricier, fewer people come" },
};

export const PALENGKE_COST = 0.8;
export const PALENGKE_TASTE = 0.06;

export const WEEKEND_BOOST = 1.15;
export const TYPHOON_DEMAND = 0.35;
const TYPHOON_CHANCE = 0.04;
const FIRST_FORECAST_DAY = 6;
const SPECIAL_BOOST = 0.1;
const SPECIAL_FATIGUE = 0.35;
const TYPHOONS = ["Ambo", "Butchoy", "Carina", "Dindo", "Enteng", "Ferdie", "Gener", "Helen", "Igme", "Julian", "Kristine", "Leon", "Marce", "Nika", "Ofel", "Pepito"] as const;

export const isWeekend = (day: number): boolean => day % 7 === 5 || day % 7 === 6;

/** Rolls tomorrow's weather the evening before, so the player can prep for it. */
export function rollForecast(s: GameState, rng: Rng): void {
  s.marketStock = Math.max(10, Math.round(expectedTomorrow(s) * (0.55 + rng() * 0.5)));
  s.forecast = s.day + 1 >= FIRST_FORECAST_DAY && rng() < TYPHOON_CHANCE ? { kind: "typhoon", name: pickOne(rng, TYPHOONS) } : undefined;
}

export const weatherFactor = (forecast: Mishap | undefined): number => (forecast?.kind === "typhoon" ? TYPHOON_DEMAND : 1);

/** How many people will probably come tomorrow, before luck. */
export function expectedTomorrow(s: GameState, special?: DishId, price: PriceLevel = s.priceLevel): number {
  return PRICE_LEVELS[price].demand * expectedDemand(s) * (isWeekend(s.day + 1) ? WEEKEND_BOOST : 1) * weatherFactor(s.forecast) * (1 + specialBoost(s, special));
}

/** Plates to cook with a little cushion, never more than the restaurant can actually serve. */
export const suggestedPlates = (s: GameState, special?: DishId, price: PriceLevel = s.priceLevel): number =>
  Math.max(5, Math.round(Math.min(expectedTomorrow(s, special, price) * 1.08, maxServed(capacity(s)))));

/** How much a special pulls people in. Running the same one day after day wears it out. */
export function specialBoost(s: GameState, special: DishId | undefined): number {
  if (!special || !s.dishes.includes(special)) return 0;
  const streak = special === s.lastSpecial ? s.specialStreak : 0;
  return SPECIAL_BOOST * getDish(special).appeal * Math.max(0, 1 - streak * SPECIAL_FATIGUE);
}

/** A sensible default for players who skip the morning card: rotate the special, prep the suggestion. */
export function autoPrep(s: GameState): Prep {
  const others = s.dishes.filter((d) => d !== s.lastSpecial);
  const special = (others.length ? others : s.dishes).toSorted((a, b) => getDish(b).appeal - getDish(a).appeal)[0];
  const plates = suggestedPlates(s, special);
  return { special, plates, market: s.marketStock >= plates ? "palengke" : "supplier", price: s.priceLevel };
}

/** Records the special so tomorrow knows whether it's a repeat. */
export function rememberSpecial(s: GameState, special: DishId | undefined): void {
  s.specialStreak = special && special === s.lastSpecial ? s.specialStreak + 1 : special ? 1 : 0;
  s.lastSpecial = special;
}

/** The most plates you can prep from this market. Palengke stock runs out; the supplier always delivers. */
export const platesAvailable = (s: GameState, market: Market): number => (market === "palengke" ? s.marketStock : Infinity);
