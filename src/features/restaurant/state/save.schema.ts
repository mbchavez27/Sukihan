import { z } from "zod";
import { DISHES } from "@/features/game-data";
import { DECOR } from "../domain/decor";
import type { GameState } from "./game-state";

const dishId = z.enum(DISHES.map((d) => d.id) as [string, ...string[]]);
const decorId = z.enum(DECOR.map((d) => d.id) as [string, ...string[]]);
const unit = z.number().min(0).max(1);
const count = z.number().int().min(0);

const mood = z.object({ taste: unit, service: unit, cleanliness: unit, ambience: unit, waiting: unit });
const dayResult = z.object({
  day: count, demand: count, served: count, lost: count, limit: z.enum(["seats", "kitchen", "service", "none"]), avgBill: z.number(),
  revenue: z.number(), ingredients: z.number(), wages: z.number(), rent: z.number(), profit: z.number(), mood,
  ratingBefore: z.number(), ratingAfter: z.number(), fameBefore: z.number(), fameAfter: z.number(), cleanlinessAfter: unit,
});

const gameStateSchema = z.object({
  version: z.literal(3), brand: z.string().min(1).max(40), day: count, cash: z.number(), fame: z.number().min(0), rating: z.number().min(0).max(5),
  cleanliness: unit, stage: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  tables: z.number().int().min(1), stoves: z.number().int().min(1), gearLevel: z.number().int().min(0).max(3),
  servers: count, cleaners: count, headChef: z.boolean(), dishes: z.array(dishId).min(1), decor: z.array(decorId),
  speed: z.union([z.literal(0), z.literal(1), z.literal(3)]), skipSummaries: z.boolean(),
  totals: z.object({ customers: z.number(), revenue: z.number() }), bestDayProfit: z.number(),
  history: z.array(dayResult), news: z.array(z.object({ day: z.number(), text: z.string(), tone: z.enum(["good", "bad", "neutral"]) })),
  goalsDone: z.array(z.string()),
});

/** Parses untrusted saved JSON. Older saves (v1, v2) and junk come back undefined, so a new game starts. */
export function parseSave(raw: unknown): GameState | undefined {
  const result = gameStateSchema.safeParse(raw);
  // The schema mirrors GameState field for field; ids are checked against the game data above.
  return result.success ? (result.data as unknown as GameState) : undefined;
}
