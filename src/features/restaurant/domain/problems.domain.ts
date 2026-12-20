import { peso } from "@/lib/format";
import type { DayResult, GameState } from "../state/game-state";
import { capacity, dailyWages } from "./restaurant.domain";
import { findItem, type ItemKey, type ShopTab } from "./shop.domain";
import { LAST_STAGE, STAGES, stageOf, type StageLevel } from "./stages";
import { BRAND_HAPPINESS_FOR_SPOONS, spoonCheck } from "./spoons.domain";
import { isTired } from "./chefs.domain";
import { STAR_FLOOR, STRIKES_TO_LOSE, daysLeft } from "./losing.domain";

export type ProblemId = "bankruptcy-warning" | "stars-warning" | "line" | "dirty" | "slow-service" | "bland" | "plain" | "empty" | "losing-money" | "branches-slipping" | "inspector-ready" | "tired-chefs";

/** Where tapping the bubble takes the player. */
export type ProblemFix = { readonly kind: "shop"; readonly tab: ShopTab; readonly item?: ItemKey } | { readonly kind: "map" } | { readonly kind: "spoons" } | { readonly kind: "chefs" };

/** The single most important thing to fix, worded for a bubble over the restaurant. */
export interface Problem {
  readonly id: ProblemId;
  readonly title: string;
  readonly tip: string;
  readonly fix: ProblemFix;
  /** Good news uses a friendlier bubble. */
  readonly good?: boolean;
}

const shop = (tab: ShopTab, item?: ItemKey): ProblemFix => ({ kind: "shop", tab, item });

const LIMIT_FIX = {
  seats: { tab: "tables", item: "table", tip: "Not enough seats. Add a table." },
  kitchen: { tab: "kitchen", item: "stove", tip: "The kitchen can't keep up. Add a stove." },
  service: { tab: "staff", item: "server", tip: "Too few hands. Hire a server." },
} as const;

/** Looks at yesterday and picks one problem, most urgent first. Undefined when all is well. */
export function topProblem(s: GameState, day: DayResult | undefined): Problem | undefined {
  if (!day) return undefined;
  const danger = daysLeft(s);
  if (danger?.reason === "bankrupt") {
    return { id: "bankruptcy-warning", title: `In debt! ${danger.days} day${danger.days === 1 ? "" : "s"} left`, tip: "Get back above ₱0 or the bank closes you. Let staff go, or add tables so more people can eat.", fix: shop("staff") };
  }
  if (danger?.reason === "no-customers" || s.rating < 2) {
    return { id: "stars-warning", title: danger ? `Customers are furious! ${danger.days} day${danger.days === 1 ? "" : "s"} left` : "Customers are unhappy", tip: `Below ${STAR_FLOOR} stars for ${STRIKES_TO_LOSE} days and nobody comes back. Clean up and fix the line first.`, fix: shop(s.cleanliness < 0.5 ? "staff" : "tables", s.cleanliness < 0.5 ? "cleaner" : undefined) };
  }
  if (day.profit < 0 && s.cash < dailyWages(s) * 3) {
    return { id: "losing-money", title: "Losing money!", tip: `You lost ${peso(-day.profit)} yesterday. Let some staff go or add tables.`, fix: shop("staff") };
  }
  const tired = s.chefs.filter(isTired);
  if (tired.length > 0) return { id: "tired-chefs", title: tired.length === 1 ? `${tired[0]?.name} is exhausted` : `${tired.length} chefs are exhausted`, tip: "Tired chefs cook slowly and badly. Give them a day off.", fix: { kind: "chefs" } };
  if (s.cleanliness < 0.45) return { id: "dirty", title: "It's dirty!", tip: "Customers hate sticky tables. Hire a cleaner.", fix: shop("staff", "cleaner") };
  if (day.lost >= Math.max(3, day.demand * 0.15) && day.limit !== "none") {
    const fix = LIMIT_FIX[day.limit];
    // When the place is full, the fix is moving somewhere bigger, not an item that no longer fits.
    if (findItem(s, fix.item)?.status === "maxed" && s.stage < LAST_STAGE) {
      const next = STAGES[(s.stage + 1) as StageLevel];
      return { id: "line", title: `${day.lost} people left!`, tip: `You're out of room. Move to a ${next.name}.`, fix: shop("tables", "space") };
    }
    // In the biggest place with everything maxed there's nothing to buy, so don't nag.
    if (findItem(s, fix.item)?.status !== "maxed") return { id: "line", title: `${day.lost} people left!`, tip: fix.tip, fix: shop(fix.tab, fix.item) };
  }
  if (s.franchises.length && s.brandHappiness < BRAND_HAPPINESS_FOR_SPOONS) {
    return { id: "branches-slipping", title: "Branches slipping", tip: s.brandHappiness < 2.3 ? "Branches below 2 stars start quitting! Train your franchisees on the Map now." : "Franchise customers are less happy. Train your franchisees on the Map.", fix: { kind: "map" } };
  }
  if (day.mood.service < 0.55) return { id: "slow-service", title: "Slow service", tip: "Customers wait too long for their food. Hire a server.", fix: shop("staff", "server") };
  if (day.mood.taste < 0.45) return { id: "bland", title: "Food is just okay", tip: "Learn a new dish or get better kitchen gear.", fix: shop("menu") };
  if (day.mood.ambience < 0.35) return { id: "plain", title: "Looks plain", tip: `Your ${stageOf(s.stage).name.toLowerCase()} needs some decor.`, fix: shop("decor") };
  const cap = capacity(s);
  if (day.served < Math.min(cap.seats, cap.kitchen, cap.service) * 0.55) {
    return { id: "empty", title: "Empty seats", tip: "Not enough people know you. New dishes and a signboard bring fame.", fix: shop("menu") };
  }
  const spoon = spoonCheck(s, day.mood);
  if (spoon.ready && s.inspector.status === "idle" && s.day >= s.inspector.cooldownUntil) {
    return { id: "inspector-ready", title: `Ready for Golden Spoon #${spoon.spoon}!`, tip: "Book the inspector to come and eat.", fix: { kind: "spoons" }, good: true };
  }
  return undefined;
}
