import { STARTER_DISHES, type DishId } from "@/features/game-data";
import type { DecorId } from "../domain/decor";
import type { StageLevel } from "../domain/stages";

export type Speed = 0 | 1 | 3;
export const SPEEDS: ReadonlyArray<Speed> = [0, 1, 3];

/** The five things that make a customer happy, each 0..1. */
export interface Mood {
  readonly taste: number;
  readonly service: number;
  readonly cleanliness: number;
  readonly ambience: number;
  readonly waiting: number;
}

export type Limit = "seats" | "kitchen" | "service" | "none";

/** One day of business, worked out when the restaurant opens and played out on screen. */
export interface DayResult {
  readonly day: number;
  readonly demand: number;
  readonly served: number;
  /** Customers who gave up waiting. */
  readonly lost: number;
  readonly limit: Limit;
  readonly avgBill: number;
  readonly revenue: number;
  readonly ingredients: number;
  readonly wages: number;
  readonly rent: number;
  readonly profit: number;
  readonly mood: Mood;
  readonly ratingBefore: number;
  readonly ratingAfter: number;
  readonly fameBefore: number;
  readonly fameAfter: number;
  readonly cleanlinessAfter: number;
}

export type Tone = "good" | "bad" | "neutral";
export interface NewsItem { readonly day: number; readonly text: string; readonly tone: Tone }

export interface GameState {
  readonly version: 3;
  readonly brand: string;
  day: number;
  cash: number;
  /** How many people know about you. Drives how many come. */
  fame: number;
  /** 0..5 stars: how happy customers are. */
  rating: number;
  cleanliness: number;
  stage: StageLevel;
  tables: number;
  stoves: number;
  gearLevel: number;
  servers: number;
  cleaners: number;
  headChef: boolean;
  dishes: DishId[];
  decor: DecorId[];
  speed: Speed;
  skipSummaries: boolean;
  totals: { customers: number; revenue: number };
  bestDayProfit: number;
  history: DayResult[];
  news: NewsItem[];
  goalsDone: string[];
}

export const STARTING_CASH = 15_000;
export const MAX_HISTORY = 60;
export const MAX_NEWS = 40;

export function createGame(brand: string): GameState {
  return {
    version: 3, brand, day: 0, cash: STARTING_CASH, fame: 12, rating: 3, cleanliness: 0.9,
    stage: 0, tables: 2, stoves: 1, gearLevel: 0, servers: 0, cleaners: 0, headChef: false,
    dishes: [...STARTER_DISHES], decor: [], speed: 1, skipSummaries: false,
    totals: { customers: 0, revenue: 0 }, bestDayProfit: 0, history: [], news: [], goalsDone: [],
  };
}

export const lastDay = (s: GameState): DayResult | undefined => s.history.at(-1);

export function addNews(s: GameState, text: string, tone: Tone = "neutral"): void {
  s.news = [{ day: s.day, text, tone }, ...s.news].slice(0, MAX_NEWS);
}
