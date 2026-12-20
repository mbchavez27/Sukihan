import {
  ISLAND_GROUPS, STARTER_DISHES, getCity,
  type CityId, type DishId, type FormatId, type IngredientTier, type IslandGroup, type MarketingLevel, type TechId,
} from "@/features/game-data";

export type Speed = 0 | 1 | 3 | 8;
export const SPEEDS: ReadonlyArray<Speed> = [0, 1, 3, 8];

export type Bottleneck = "demand" | "seats" | "counter" | "cooks" | "servers";
export type StaffRole = "cooks" | "servers" | "cleaners";

export interface SatisfactionScores {
  readonly food: number;
  readonly service: number;
  readonly cleanliness: number;
  readonly value: number;
  readonly waiting: number;
}

/** What happened at one branch yesterday. */
export interface BranchDay {
  readonly demand: number;
  readonly served: number;
  readonly seatCapacity: number;
  readonly cookCapacity: number;
  readonly serverCapacity: number;
  readonly bottleneck: Bottleneck;
  readonly revenue: number;
  readonly profit: number;
  readonly food: number;
  readonly wages: number;
  readonly rent: number;
  readonly utilities: number;
  readonly fees: number;
  readonly marketing: number;
  readonly satisfaction: number;
  readonly scores: SatisfactionScores;
  readonly ticket: number;
}

export interface Branch {
  readonly id: number;
  readonly city: CityId;
  readonly format: FormatId;
  readonly franchise: boolean;
  readonly openedDay: number;
  seatLevel: number;
  kitchenLevel: number;
  cooks: number;
  servers: number;
  cleaners: number;
  cookSkill: number;
  serverSkill: number;
  morale: number;
  cleanliness: number;
  rating: number;
  marketing: MarketingLevel;
  manager: boolean;
  rentFactor: number;
  yesterday?: BranchDay;
}

/** Chain-wide money in and out for one day. */
export interface DayLedger {
  readonly revenue: number;
  readonly royalties: number;
  readonly fees: number;
  readonly food: number;
  readonly wages: number;
  readonly rent: number;
  readonly utilities: number;
  readonly marketing: number;
  readonly hq: number;
  readonly hubs: number;
  readonly interest: number;
  readonly profit: number;
  readonly customers: number;
}

export interface Modifier {
  readonly kind: "demand" | "food";
  readonly factor: number;
  readonly untilDay: number;
  readonly group?: IslandGroup;
  readonly city?: CityId;
}

export type Tone = "good" | "bad" | "neutral";
export interface NewsItem {
  readonly day: number;
  readonly text: string;
  readonly tone: Tone;
}

export interface HistoryPoint {
  readonly day: number;
  readonly revenue: number;
  readonly profit: number;
  readonly customers: number;
}

export interface GameState {
  readonly version: 2;
  readonly brand: string;
  readonly home: CityId;
  day: number;
  cash: number;
  loan: number;
  equity: number;
  speed: Speed;
  menu: DishId[];
  unlockedDishes: DishId[];
  priceFactor: number;
  tier: IngredientTier;
  wageFactor: number;
  research: { done: TechId[]; current?: TechId; progress: number };
  hubs: Record<IslandGroup, boolean>;
  awareness: Partial<Record<CityId, number>>;
  competitionBonus: Partial<Record<CityId, number>>;
  branches: Branch[];
  history: HistoryPoint[];
  news: NewsItem[];
  goalsDone: string[];
  totals: { customers: number; revenue: number };
  bestDayProfit: number;
  modifiers: Modifier[];
  nextBranchId: number;
  lastLedger?: DayLedger;
  won: boolean;
}

export const STARTING_CASH = 600_000;
export const MAX_NEWS = 60;
export const MAX_HISTORY = 120;

export function createGame(brand: string, home: CityId): GameState {
  const homeGroup = getCity(home).group;
  const hubs = Object.fromEntries(ISLAND_GROUPS.map((g) => [g, g === homeGroup])) as Record<IslandGroup, boolean>;
  const state: GameState = {
    version: 2, brand, home, day: 0, cash: STARTING_CASH, loan: 0, equity: 1, speed: 1,
    menu: [...STARTER_DISHES], unlockedDishes: [...STARTER_DISHES], priceFactor: 1, tier: "standard", wageFactor: 1,
    research: { done: [], progress: 0 }, hubs, awareness: { [home]: 0.1 }, competitionBonus: {},
    branches: [], history: [], news: [], goalsDone: [], totals: { customers: 0, revenue: 0 }, bestDayProfit: 0,
    modifiers: [], nextBranchId: 1, won: false,
  };
  return state;
}

export const hasTech = (s: GameState, tech: TechId): boolean => s.research.done.includes(tech);
export const homeGroup = (s: GameState): IslandGroup => getCity(s.home).group;
