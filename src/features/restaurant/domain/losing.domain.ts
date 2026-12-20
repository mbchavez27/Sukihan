import { getCity } from "@/features/game-data";
import { peso } from "@/lib/format";
import { addNews, type DayResult, type GameState } from "../state/game-state";

/** Days in a row in debt, or below the star floor, before the restaurant closes for good. */
export const STRIKES_TO_LOSE = 5;
export const STAR_FLOOR = 2;
/** Branches this unhappy start quitting the franchise, newest first, one per day. */
export const BRANCH_QUIT_HAPPINESS = 2;

export type LossReason = "bankrupt" | "no-customers";

export interface Loss { readonly reason: LossReason; readonly title: string; readonly line: string }

/** Updates the losing counters after a day is booked. Returns the city of a branch that quit, if any. */
export function trackStrikes(s: GameState): string | undefined {
  s.debtDays = s.cash < 0 ? s.debtDays + 1 : 0;
  s.lowStarDays = s.rating < STAR_FLOOR ? s.lowStarDays + 1 : 0;
  if (s.cash < 0) addNews(s, `${s.brand} is ${peso(-s.cash)} in debt. The bank is watching.`, "bad");
  const newest = s.franchises.at(-1);
  if (newest && s.brandHappiness < BRANCH_QUIT_HAPPINESS) {
    s.franchises = s.franchises.slice(0, -1);
    const name = getCity(newest.city).name;
    addNews(s, `Your ${name} branch was so unhappy it quit the franchise.`, "bad");
    return name;
  }
  return undefined;
}

/** Whether the game is lost. */
export function lossOf(s: GameState): Loss | undefined {
  if (s.debtDays >= STRIKES_TO_LOSE) return { reason: "bankrupt", title: "Bankrupt", line: `${s.brand} spent ${STRIKES_TO_LOSE} days in a row in debt, and the bank took the keys.` };
  if (s.lowStarDays >= STRIKES_TO_LOSE) return { reason: "no-customers", title: "Closed for good", line: `After ${STRIKES_TO_LOSE} days under ${STAR_FLOOR} stars, nobody comes to ${s.brand} anymore.` };
  return undefined;
}

/** How many more bad days the player has, for warnings. Undefined when there's no danger. */
export function daysLeft(s: GameState): { readonly reason: LossReason; readonly days: number } | undefined {
  if (s.debtDays > 0) return { reason: "bankrupt", days: STRIKES_TO_LOSE - s.debtDays };
  if (s.lowStarDays > 0) return { reason: "no-customers", days: STRIKES_TO_LOSE - s.lowStarDays };
  return undefined;
}

export const mishapNews = (d: DayResult): string | undefined =>
  d.mishap?.kind === "typhoon" ? `Typhoon ${d.mishap.name} kept most people home today.`
  : d.mishap?.kind === "health-fine" ? `A health inspector fined you ${peso(d.mishap.fine)} for the mess.` : undefined;
