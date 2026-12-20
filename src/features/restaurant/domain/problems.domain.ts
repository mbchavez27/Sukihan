import { peso } from "@/lib/format";
import type { DayResult, GameState } from "../state/game-state";
import { capacity, dailyWages } from "./restaurant.domain";
import { findItem, type ItemKey, type ShopTab } from "./shop.domain";
import { LAST_STAGE, STAGES, stageOf, type StageLevel } from "./stages";

export type ProblemId = "line" | "dirty" | "slow-service" | "bland" | "plain" | "empty" | "losing-money";

/** The single most important thing to fix, worded for a bubble over the restaurant. */
export interface Problem {
  readonly id: ProblemId;
  readonly title: string;
  readonly tip: string;
  readonly tab: ShopTab;
  readonly item?: ItemKey;
}

const LIMIT_FIX = {
  seats: { tab: "tables", item: "table", tip: "Not enough seats. Add a table." },
  kitchen: { tab: "kitchen", item: "stove", tip: "The kitchen can't keep up. Add a stove." },
  service: { tab: "staff", item: "server", tip: "Too few hands. Hire a server." },
} as const;

/** Looks at yesterday and picks one problem, most urgent first. Undefined when all is well. */
export function topProblem(s: GameState, day: DayResult | undefined): Problem | undefined {
  if (!day) return undefined;
  if (day.profit < 0 && s.cash < dailyWages(s) * 3) {
    return { id: "losing-money", title: "Losing money!", tip: `You lost ${peso(-day.profit)} yesterday. Let some staff go or add tables.`, tab: "staff" };
  }
  if (s.cleanliness < 0.45) return { id: "dirty", title: "It's dirty!", tip: "Customers hate sticky tables. Hire a cleaner.", tab: "staff", item: "cleaner" };
  if (day.lost >= Math.max(3, day.demand * 0.15) && day.limit !== "none") {
    const fix = LIMIT_FIX[day.limit];
    // When the place is full, the fix is moving somewhere bigger, not an item that no longer fits.
    if (findItem(s, fix.item)?.status === "maxed" && s.stage < LAST_STAGE) {
      const next = STAGES[(s.stage + 1) as StageLevel];
      return { id: "line", title: `${day.lost} people left!`, tip: `You're out of room. Move to a ${next.name}.`, tab: "tables", item: "space" };
    }
    // In the biggest place with everything maxed there's nothing to buy, so don't nag.
    if (findItem(s, fix.item)?.status !== "maxed") return { id: "line", title: `${day.lost} people left!`, tip: fix.tip, tab: fix.tab, item: fix.item };
  }
  if (day.mood.service < 0.55) return { id: "slow-service", title: "Slow service", tip: "Customers wait too long for their food. Hire a server.", tab: "staff", item: "server" };
  if (day.mood.taste < 0.45) return { id: "bland", title: "Food is just okay", tip: "Learn a new dish or get better kitchen gear.", tab: "menu" };
  if (day.mood.ambience < 0.35) return { id: "plain", title: "Looks plain", tip: `Your ${stageOf(s.stage).name.toLowerCase()} needs some decor.`, tab: "decor" };
  const cap = capacity(s);
  if (day.served < Math.min(cap.seats, cap.kitchen, cap.service) * 0.55) {
    return { id: "empty", title: "Empty seats", tip: "Not enough people know you. New dishes and a signboard bring fame.", tab: "menu" };
  }
  return undefined;
}
