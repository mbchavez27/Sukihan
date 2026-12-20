import { CITIES } from "@/features/game-data";
import type { GameState } from "../state/game-state";
import { companyValuation } from "./finance.domain";
import { citiesWithBranches, islandGroupsWithBranches } from "./events.domain";
import { addNews } from "./news.domain";
import { peso } from "@/lib/format";

export interface Goal {
  readonly id: string;
  readonly title: string;
  readonly reward: number;
  readonly isMet: (s: GameState) => boolean;
}

export const FINAL_GOAL_ID = "national";

export const GOALS: ReadonlyArray<Goal> = [
  { id: "serve-1k", title: "Serve 1,000 customers", reward: 50_000, isMet: (s) => s.totals.customers >= 1000 },
  { id: "day-10k", title: "Earn ₱10k profit in a single day", reward: 75_000, isMet: (s) => s.bestDayProfit >= 10_000 },
  { id: "four-stars", title: "Reach 4.0 stars at any branch", reward: 100_000, isMet: (s) => s.branches.some((b) => b.rating >= 4) },
  { id: "second-branch", title: "Open your 2nd branch", reward: 150_000, isMet: (s) => s.branches.length >= 2 },
  { id: "three-cities", title: "Operate in 3 cities", reward: 300_000, isMet: (s) => citiesWithBranches(s) >= 3 },
  { id: "three-groups", title: "Reach all 3 island groups", reward: 1_000_000, isMet: (s) => islandGroupsWithBranches(s) >= 3 },
  { id: "ten-branches", title: "Run 10 branches (franchises count)", reward: 1_500_000, isMet: (s) => s.branches.length >= 10 },
  { id: "fine-dining", title: "Open a Fine Dining restaurant", reward: 2_000_000, isMet: (s) => s.branches.some((b) => b.format === "fine") },
  { id: "day-1m", title: "Earn ₱1M profit in a single day", reward: 5_000_000, isMet: (s) => s.bestDayProfit >= 1e6 },
  { id: "valuation", title: "Company valuation of ₱500M", reward: 0, isMet: (s) => companyValuation(s) >= 5e8 },
  { id: FINAL_GOAL_ID, title: `Be in all ${CITIES.length} cities: Pambansang Kainan`, reward: 0, isMet: (s) => citiesWithBranches(s) >= CITIES.length },
];

/** Pays out newly met goals. Returns the goals reached this call. */
export function claimGoals(s: GameState): Goal[] {
  const reached = GOALS.filter((g) => !s.goalsDone.includes(g.id) && g.isMet(s));
  for (const g of reached) {
    s.goalsDone.push(g.id);
    s.cash += g.reward;
    addNews(s, `Goal reached: ${g.title}${g.reward ? ` (+${peso(g.reward)})` : ""}`, "good");
  }
  return reached;
}
