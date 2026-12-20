import { z } from "zod";
import { CITIES, DISHES, FORMAT_IDS, ISLAND_GROUPS, TECHS } from "@/features/game-data";
import type { GameState } from "./game-state";

const cityId = z.enum(CITIES.map((c) => c.id) as [string, ...string[]]);
const dishId = z.enum(DISHES.map((d) => d.id) as [string, ...string[]]);
const techId = z.enum(TECHS.map((t) => t.id) as [string, ...string[]]);
const formatId = z.enum(FORMAT_IDS as [string, ...string[]]);
const unit = z.number().min(0).max(1);

const branchDay = z.object({
  demand: z.number(), served: z.number(), seatCapacity: z.number(), cookCapacity: z.number(), serverCapacity: z.number(),
  bottleneck: z.enum(["demand", "seats", "counter", "cooks", "servers"]),
  revenue: z.number(), profit: z.number(), food: z.number(), wages: z.number(), rent: z.number(), utilities: z.number(),
  fees: z.number(), marketing: z.number(), satisfaction: z.number(), ticket: z.number(),
  scores: z.object({ food: z.number(), service: z.number(), cleanliness: z.number(), value: z.number(), waiting: z.number() }),
});

const branch = z.object({
  id: z.number().int(), city: cityId, format: formatId, franchise: z.boolean(), openedDay: z.number().int(),
  seatLevel: z.number().int().min(1).max(5), kitchenLevel: z.number().int().min(1).max(5),
  cooks: z.number().int().min(0), servers: z.number().int().min(0), cleaners: z.number().int().min(0),
  cookSkill: unit, serverSkill: unit, morale: unit, cleanliness: unit, rating: z.number().min(0).max(5),
  marketing: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]), manager: z.boolean(), rentFactor: z.number().positive(),
  yesterday: branchDay.optional(),
});

const gameStateSchema = z.object({
  version: z.literal(2), brand: z.string().min(1).max(40), home: cityId, day: z.number().int().min(0),
  cash: z.number(), loan: z.number().min(0), equity: z.number().min(0).max(1),
  speed: z.union([z.literal(0), z.literal(1), z.literal(3), z.literal(8)]),
  menu: z.array(dishId).min(1), unlockedDishes: z.array(dishId), priceFactor: z.number(), tier: z.enum(["budget", "standard", "premium"]),
  wageFactor: z.number(), research: z.object({ done: z.array(techId), current: techId.optional(), progress: z.number() }),
  hubs: z.object(Object.fromEntries(ISLAND_GROUPS.map((g) => [g, z.boolean()]))),
  awareness: z.partialRecord(cityId, unit), competitionBonus: z.partialRecord(cityId, z.number()),
  branches: z.array(branch),
  history: z.array(z.object({ day: z.number(), revenue: z.number(), profit: z.number(), customers: z.number() })),
  news: z.array(z.object({ day: z.number(), text: z.string(), tone: z.enum(["good", "bad", "neutral"]) })),
  goalsDone: z.array(z.string()), totals: z.object({ customers: z.number(), revenue: z.number() }), bestDayProfit: z.number(),
  modifiers: z.array(z.object({ kind: z.enum(["demand", "food"]), factor: z.number(), untilDay: z.number(), group: z.enum(ISLAND_GROUPS).optional(), city: cityId.optional() })),
  nextBranchId: z.number().int(), lastLedger: z.record(z.string(), z.number()).optional(), won: z.boolean(),
});

/** Parses untrusted saved JSON. Returns undefined for anything that is not a valid v2 save. */
export function parseSave(raw: unknown): GameState | undefined {
  const result = gameStateSchema.safeParse(raw);
  // The schema mirrors GameState field for field; ids are validated against the game data above.
  return result.success ? (result.data as unknown as GameState) : undefined;
}
