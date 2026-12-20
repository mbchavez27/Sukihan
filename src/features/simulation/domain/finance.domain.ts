import { FORMATS } from "@/features/game-data";
import type { GameState } from "../state/game-state";
import { ownedBranches } from "./branch.domain";

export const LOAN_DAILY_RATE = 0.0005;
export const OVERDRAFT_DAILY_RATE = 0.001;
export const BANKRUPTCY_LINE = -1_000_000;
export const LOAN_STEP = 500_000;

const recent = (s: GameState) => s.history.slice(-30);
const average = (xs: ReadonlyArray<number>) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function creditLimit(s: GameState): number {
  const avgRevenue = average(recent(s).map((h) => h.revenue));
  return Math.round((1e6 + 40 * avgRevenue) / 1e5) * 1e5;
}

export function companyValuation(s: GameState): number {
  const assets = ownedBranches(s).reduce((sum, b) => {
    const cost = FORMATS[b.format].buildCost;
    return sum + cost * 0.5 + cost * 0.075 * (b.seatLevel - 1) + cost * 0.1 * (b.kitchenLevel - 1);
  }, 0);
  const avgProfit = average(recent(s).map((h) => h.profit));
  const franchises = s.branches.filter((b) => b.franchise).length;
  return Math.max(0, s.cash - s.loan + assets + Math.max(0, avgProfit) * 365 * 3 + franchises * 300_000);
}

export const isBankrupt = (s: GameState): boolean => s.cash < BANKRUPTCY_LINE;
