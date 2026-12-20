import { z } from "zod";
import type { DayResult, GameState } from "./game-state";
import type { Hosting, ServiceRequest } from "../domain/requests.domain";
import { dayResultSchema } from "./save.schema";

/**
 * A business day that was open when the page closed. Saved beside the game so a reload picks the
 * day up where it was instead of starting the morning over.
 */
export interface DayInProgress {
  readonly brand: string;
  readonly plan: DayResult;
  /** Seconds into the business day. */
  readonly clock: number;
  /** Money already paid out today (and already in the saved cash). */
  readonly paid: number;
  readonly requests: ReadonlyArray<ServiceRequest>;
  /** Requests you handled or let run out. Ones still on screen at the reload are in neither, so they pop up again. */
  readonly handled: ReadonlyArray<number>;
  readonly missed: ReadonlyArray<number>;
  readonly hosting: Required<Hosting>;
}

const count = z.number().int().min(0);
const schema = z.object({
  version: z.literal(1),
  brand: z.string(),
  plan: dayResultSchema,
  clock: z.number().min(0),
  paid: z.number().min(0),
  requests: z.array(z.object({ id: count, kind: z.enum(["complaint", "spill", "tip", "order-up", "fire", "vip"]), at: z.number().min(0).max(1) })),
  handled: z.array(count),
  missed: z.array(count),
  hosting: z.object({ seatedByYou: count, seatedByStaff: count, clearedByYou: count, orderedByYou: count, servedByYou: count, billedByYou: count, walkedOut: count }),
});

export const serializeDay = (d: DayInProgress): unknown => ({ version: 1, ...d });

/** The saved day, if it is valid and belongs to the very next day of this game. */
export function parseDayInProgress(raw: unknown, s: GameState): DayInProgress | undefined {
  const r = schema.safeParse(raw);
  if (!r.success) return undefined;
  const { version: _, ...d } = r.data;
  return d.brand === s.brand && d.plan.day === s.day + 1 ? (d as unknown as DayInProgress) : undefined;
}
