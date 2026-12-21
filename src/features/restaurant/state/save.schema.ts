import { z } from "zod";
import { CITIES, DISHES } from "@/features/game-data";
import { DECOR } from "../domain/decor";
import { TRACK_DEFAULTS, type GameState } from "./game-state";
import { syncChefs } from "../domain/chefs.domain";
import { UPGRADES } from "../domain/upgrades.domain";

const dishId = z.enum(DISHES.map((d) => d.id) as [string, ...string[]]);
const decorId = z.enum(DECOR.map((d) => d.id) as [string, ...string[]]);
const cityId = z.enum(CITIES.map((c) => c.id) as [string, ...string[]]);
const unit = z.number().min(0).max(1);
const count = z.number().int().min(0);
const cell = z.object({ c: z.number().int().min(0).max(99), r: z.number().int().min(0).max(99) });

const mishap = z.discriminatedUnion("kind", [z.object({ kind: z.literal("typhoon"), name: z.string() }), z.object({ kind: z.literal("health-fine"), fine: z.number() })]);
const mood = z.object({ taste: unit, service: unit, cleanliness: unit, ambience: unit, waiting: unit });
export const dayResultSchema = z.object({
  day: count, demand: count, served: count, lost: count, limit: z.enum(["seats", "kitchen", "service", "none"]), avgBill: z.number(),
  revenue: z.number(), ingredients: z.number(), wages: z.number(), rent: z.number(), profit: z.number(), mood,
  ratingBefore: z.number(), ratingAfter: z.number(), fameBefore: z.number(), fameAfter: z.number(), cleanlinessAfter: unit,
  royalties: z.number().default(0),
  inspection: z.object({ spoon: z.number().int().min(1).max(3), passed: z.boolean(), reason: z.string().optional() }).optional(),
  mishap: mishap.optional(),
  prepared: count.default(0), soldOut: count.default(0), wasted: count.default(0), special: dishId.optional(), market: z.enum(["supplier", "palengke"]).default("supplier"), price: z.enum(["mura", "sakto", "mahal"]).default("sakto"), chefsOff: z.array(z.object({ id: count, off: z.enum(["rest", "train"]) })).default([]),
  service: z.object({
    handled: count, missed: count, tips: z.number(), comps: z.number(), repairs: z.number(), walkouts: count, refunds: z.number(),
    stars: z.number(), fame: z.number(), cleanliness: z.number(),
    seatedByYou: count.default(0), seatedByStaff: count.default(0), clearedByYou: count.default(0), orderedByYou: count.default(0), servedByYou: count.default(0), billedByYou: count.default(0),
  }).optional(),
});

const v3Schema = z.object({
  version: z.literal(3), brand: z.string().min(1).max(40), day: count, cash: z.number(), fame: z.number().min(0), rating: z.number().min(0).max(5),
  cleanliness: unit, stage: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  tables: z.number().int().min(1), stoves: z.number().int().min(1), gearLevel: z.number().int().min(0).max(3),
  servers: count, cleaners: count, headChef: z.boolean(), dishes: z.array(dishId).min(1), decor: z.array(decorId),
  // Old saves used 3 for Fast; it's 2 now.
  speed: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3).transform(() => 2 as const)]), skipSummaries: z.boolean(),
  totals: z.object({ customers: z.number(), revenue: z.number() }), bestDayProfit: z.number(),
  history: z.array(dayResultSchema), news: z.array(z.object({ day: z.number(), text: z.string(), tone: z.enum(["good", "bad", "neutral"]) })),
  goalsDone: z.array(z.string()),
});

const v4Schema = v3Schema.extend({
  version: z.literal(4),
  premiumIngredients: z.boolean(), sommelier: z.boolean(), spoons: z.number().int().min(0).max(3),
  inspector: z.object({ status: z.enum(["idle", "booked"]), cooldownUntil: z.number() }),
  franchises: z.array(z.object({ city: cityId, openedDay: z.number().int() })),
  brandHappiness: z.number().min(0).max(5), trainingLevel: count, // The capstone trophy was "pambansang-kainan" before the rename to Sukihan.
  trophies: z.array(z.string().transform((t) => (t === "pambansang-kainan" ? "pambansang-sukihan" : t))), muted: z.boolean(),
  // Added after v4 shipped; older v4 saves start these counters at zero.
  debtDays: count.default(0), lowStarDays: count.default(0),
  forecast: mishap.optional(), lastSpecial: dishId.optional(), specialStreak: count.default(0), autoPrep: z.boolean().default(false),
  chefs: z.array(z.object({ id: count, name: z.string().max(40), skill: z.number().int().min(1).max(3), energy: unit, off: z.enum(["rest", "train"]).optional() })).default([]),
  marketStock: count.default(0),
  priceLevel: z.enum(["mura", "sakto", "mahal"]).default("sakto"),
  pixelArt: z.boolean().default(true),
  upgrades: z.array(z.enum(UPGRADES.map((u) => u.id) as [string, ...string[]])).default([]),
  floor: z.object({
    stage: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
    tables: z.array(cell).max(64), stoves: z.array(cell).max(16),
    items: z.object({ plants: cell.optional(), aquarium: cell.optional(), rice: cell.optional() }),
  }).optional(),
  tutorial: z.number().int().min(0).max(99).optional(),
});

/**
 * Parses untrusted saved JSON. v4 loads as is; v3 (Act 1 only) is upgraded with the track defaults.
 * Older saves (v1, v2) and junk come back undefined, so a new game starts.
 */
export function parseSave(raw: unknown): GameState | undefined {
  // The schemas mirror GameState field for field; ids are checked against the game data above.
  const v4 = v4Schema.safeParse(raw);
  const v3 = v4.success ? undefined : v3Schema.safeParse(raw);
  const s = v4.success ? (v4.data as unknown as GameState)
    : v3?.success ? ({ ...(v3.data as unknown as Omit<GameState, "version">), ...TRACK_DEFAULTS, version: 4 } as GameState)
    : undefined;
  if (s) syncChefs(s);
  return s;
}
