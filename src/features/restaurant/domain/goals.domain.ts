import { peso } from "@/lib/format";
import { addNews, type GameState } from "../state/game-state";

export interface Goal {
  readonly id: string;
  readonly title: string;
  readonly reward: number;
  /** [current, target] for the goal bar's fill. */
  readonly progress: (s: GameState) => readonly [number, number];
}

const reached = (s: GameState, g: Goal) => { const [cur, target] = g.progress(s); return cur >= target; };

/** Act 1: from street stall to a restaurant people talk about. Done in order, one at a time. */
export const GOALS: ReadonlyArray<Goal> = [
  { id: "first-customers", title: "Serve 60 customers", reward: 1000, progress: (s) => [s.totals.customers, 60] },
  { id: "hire-server", title: "Hire a server", reward: 1500, progress: (s) => [s.servers, 1] },
  { id: "add-table", title: "Add a table", reward: 1000, progress: (s) => [s.tables, 3] },
  { id: "first-decor", title: "Buy a decoration", reward: 1000, progress: (s) => [s.decor.length, 1] },
  { id: "rating-35", title: "Reach 3.5 stars", reward: 3000, progress: (s) => [Math.floor(s.rating * 10) / 10, 3.5] },
  { id: "carinderia", title: "Move into a Carinderia", reward: 5000, progress: (s) => [s.stage, 1] },
  { id: "six-dishes", title: "Have 6 dishes on the menu", reward: 5000, progress: (s) => [s.dishes.length, 6] },
  { id: "fame-100", title: "Reach 100 fame", reward: 10_000, progress: (s) => [Math.floor(s.fame), 100] },
  { id: "day-10k", title: "Make ₱10,000 profit in one day", reward: 15_000, progress: (s) => [Math.max(0, Math.round(s.bestDayProfit)), 10_000] },
  { id: "restaurant", title: "Move into a Restaurant", reward: 20_000, progress: (s) => [s.stage, 2] },
  { id: "rating-42", title: "Reach 4.2 stars", reward: 30_000, progress: (s) => [Math.floor(s.rating * 10) / 10, 4.2] },
];

export const currentGoal = (s: GameState): Goal | undefined => GOALS.find((g) => !s.goalsDone.includes(g.id));
export const actOneComplete = (s: GameState): boolean => currentGoal(s) === undefined;

/** Completes the current goal (and any after it already met). Returns the goals just finished. */
export function claimGoals(s: GameState): Goal[] {
  const done: Goal[] = [];
  for (let g = currentGoal(s); g && reached(s, g); g = currentGoal(s)) {
    s.goalsDone.push(g.id);
    s.cash += g.reward;
    addNews(s, `Goal done: ${g.title} (+${peso(g.reward)})`, "good");
    done.push(g);
  }
  return done;
}

export type TrophyId = "golden-spoons" | "national-chain" | "pambansang-sukihan";
export interface Trophy { readonly id: TrophyId; readonly title: string; readonly line: string }
export const TROPHIES: ReadonlyArray<Trophy> = [
  { id: "golden-spoons", title: "Three Golden Spoons", line: "The best restaurant in the country. Food critics line up outside." },
  { id: "national-chain", title: "National chain", line: "From Laoag to General Santos, everyone has eaten at your place." },
  { id: "pambansang-sukihan", title: "Pambansang Sukihan", line: "Three Golden Spoons and a branch in every city. A true national treasure." },
];

/** Trophies earned but not yet celebrated. Marks them celebrated. */
export function claimTrophies(s: GameState, allCities: number): Trophy[] {
  const earned = new Set<TrophyId>();
  if (s.spoons >= 3) earned.add("golden-spoons");
  if (s.franchises.length >= allCities) earned.add("national-chain");
  if (earned.has("golden-spoons") && earned.has("national-chain")) earned.add("pambansang-sukihan");
  const fresh = TROPHIES.filter((t) => earned.has(t.id) && !s.trophies.includes(t.id));
  s.trophies = [...s.trophies, ...fresh.map((t) => t.id)];
  return fresh;
}
