import { STARTER_DISHES, type CityId, type DishId } from "@/features/game-data";
import type { DecorId } from "../domain/decor";
import type { UpgradeId } from "../domain/upgrades.domain";
import type { StageLevel } from "../domain/stages";
import type { FloorPlan } from "../domain/floor.domain";

/** Paused, normal, or Fast (2×): on Fast guests lose patience twice as quickly while staff keep their pace. */
export type Speed = 0 | 1 | 2;
export const SPEEDS: ReadonlyArray<Speed> = [0, 1, 2];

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
  /** Money from franchise branches today. Included in `profit`. */
  readonly royalties: number;
  /** Set on the day a Golden Spoon inspector came to eat. */
  readonly inspection?: Inspection;
  /** Bad luck that hit today. */
  readonly mishap?: Mishap;
  /** Plates cooked in the morning. Unsold ones are wasted. */
  readonly prepared: number;
  /** People who wanted to eat but the food ran out. Included in `lost`. */
  readonly soldOut: number;
  readonly wasted: number;
  readonly special?: DishId;
  readonly market: Market;
  readonly price: PriceLevel;
  /** Chefs who had this day off, and why. */
  readonly chefsOff: ReadonlyArray<{ readonly id: number; readonly off: "rest" | "train" }>;
  /** What the manager did during service; added when the day closes. */
  readonly service?: ServiceReport;
}

/** A named cook on your line. You manage them; they do the cooking. */
export interface Chef {
  readonly id: number;
  readonly name: string;
  /** 1 to 3 stars. */
  readonly skill: number;
  /** 0 (exhausted) to 1 (fresh). */
  readonly energy: number;
  /** Set for tomorrow: resting or at cooking class. */
  readonly off?: "rest" | "train";
}

/** Menu prices for the day: cheap pulls people in, pricey earns more per plate. */
export type PriceLevel = "mura" | "sakto" | "mahal";

/** Where the morning's ingredients come from. */
export type Market = "supplier" | "palengke";

/** The outcome of the live requests the player handled (or didn't) during one day. */
export interface ServiceReport {
  readonly handled: number;
  readonly missed: number;
  readonly tips: number;
  readonly comps: number;
  readonly repairs: number;
  /** Customers who stormed out over an ignored complaint and didn't pay. */
  readonly walkouts: number;
  readonly refunds: number;
  readonly stars: number;
  readonly fame: number;
  readonly cleanliness: number;
  /** Host stand: parties you seated, parties staff seated for you, tables you cleared. */
  readonly seatedByYou: number;
  readonly seatedByStaff: number;
  readonly clearedByYou: number;
  readonly orderedByYou: number;
  readonly servedByYou: number;
  readonly billedByYou?: number;
}

/** Things that go wrong on their own. A typhoon keeps people home; a dirty kitchen gets fined. Fines are included in `profit`. */
export type Mishap = { readonly kind: "typhoon"; readonly name: string } | { readonly kind: "health-fine"; readonly fine: number };

export interface Inspection {
  /** The spoon being tried for: 1, 2 or 3. */
  readonly spoon: number;
  readonly passed: boolean;
  /** What let the inspector down, when they left unimpressed. */
  readonly reason?: string;
}

export interface Franchise { readonly city: CityId; readonly openedDay: number }

export type Tone = "good" | "bad" | "neutral";
export interface NewsItem { readonly day: number; readonly text: string; readonly tone: Tone }

export interface GameState {
  readonly version: 4;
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
  // ----- Golden Spoon track -----
  premiumIngredients: boolean;
  sommelier: boolean;
  spoons: number;
  /** "booked" means the inspector comes to eat on the next business day. */
  inspector: { status: "idle" | "booked"; cooldownUntil: number };
  // ----- Franchise track -----
  franchises: Franchise[];
  /** 0..5 stars: how happy customers are across all franchise branches. */
  brandHappiness: number;
  trainingLevel: number;
  /** Trophies already celebrated, so the big card shows once. */
  trophies: string[];
  muted: boolean;
  // ----- Losing -----
  /** Days in a row that ended with cash below zero. Five means bankruptcy. */
  debtDays: number;
  /** Days in a row that ended below 2 stars. Five means nobody comes anymore. */
  lowStarDays: number;
  // ----- Daily management -----
  /** Weather known the evening before, so the morning prep can plan for it. */
  forecast?: Mishap;
  lastSpecial?: DishId;
  /** Days in a row the same special ran; regulars get bored of it. */
  specialStreak: number;
  /** Skip the morning prep card and use the suggested plan. */
  autoPrep: boolean;
  chefs: Chef[];
  /** Small upgrades bought from the shop (bench, TV, receptionist, …). */
  upgrades: UpgradeId[];
  /** Chunky pixel-art rendering (a look setting, saved with the game). */
  pixelArt: boolean;
  /** Today's prices; remembered for tomorrow's prep card. */
  priceLevel: PriceLevel;
  /** Plates' worth of fresh ingredients the palengke has tomorrow morning. */
  marketStock: number;
  /** Where tables, stoves and floor decor stand. Missing in old saves: the default arrangement is used. */
  floor?: FloorPlan;
  /** The first-day tutorial step; undefined once it's done or skipped (and for old saves). */
  tutorial?: number;
}

export const STARTING_CASH = 15_000;
export const MAX_HISTORY = 60;
export const MAX_NEWS = 40;

/** Starting values for everything added after Act 1; also used to upgrade v3 saves. */
export const TRACK_DEFAULTS = {
  premiumIngredients: false, sommelier: false, spoons: 0, inspector: { status: "idle" as const, cooldownUntil: 0 },
  franchises: [] as Franchise[], brandHappiness: 3.5, trainingLevel: 0, trophies: [] as string[], muted: false,
  debtDays: 0, lowStarDays: 0, specialStreak: 0, autoPrep: false, chefs: [], marketStock: 0, priceLevel: "sakto" as PriceLevel, pixelArt: true, upgrades: [] as UpgradeId[],
};

export function createGame(brand: string): GameState {
  return {
    version: 4, brand, day: 0, cash: STARTING_CASH, fame: 12, rating: 3, cleanliness: 0.9,
    stage: 0, tables: 2, stoves: 1, gearLevel: 0, servers: 0, cleaners: 0, headChef: false,
    dishes: [...STARTER_DISHES], decor: [], speed: 1, skipSummaries: false,
    totals: { customers: 0, revenue: 0 }, bestDayProfit: 0, history: [], news: [], goalsDone: [],
    ...TRACK_DEFAULTS,
    tutorial: 0,
  };
}

export const lastDay = (s: GameState): DayResult | undefined => s.history.at(-1);

export function addNews(s: GameState, text: string, tone: Tone = "neutral"): void {
  s.news = [{ day: s.day, text, tone }, ...s.news].slice(0, MAX_NEWS);
}
