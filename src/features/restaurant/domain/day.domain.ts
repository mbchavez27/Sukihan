import { clamp } from "@/lib/format";
import { between, type Rng } from "@/lib/rng";
import { MAX_HISTORY, type DayResult, type GameState } from "../state/game-state";
import { nextBrandHappiness, totalRoyalties } from "./franchise.domain";
import { applyInspection, judgeInspection } from "./spoons.domain";
import { averageBill, capacity, dailyWages, expectedDemand, maxServed, menuAverages, moodFor, moodStars, tightestLimit } from "./restaurant.domain";
import { stageOf } from "./stages";

const WEEKEND_BOOST = 1.15;
const DIRT_PER_CUSTOMER = 0.012;
const CLEANING_PER_CLEANER = 0.5;
const OWNER_WIPES = 0.08;
const RATING_STEP = 0.25;
const FAME_PER_HAPPY_CUSTOMER = 0.06;
const FAME_DECAY = 0.01;
/** People turned away grumble to friends; this keeps fame from running far past what you can serve. */
const FAME_LOST_PER_TURNED_AWAY = 0.05;
const MIN_FAME = 5;

const isWeekend = (day: number) => day % 7 === 5 || day % 7 === 6;

/**
 * Plans the next day from the restaurant as it stands at opening time.
 * Pure: it reads the state and returns what will happen; `closeDay` books it.
 */
export function planDay(s: GameState, rng: Rng): DayResult {
  const day = s.day + 1;
  const demand = Math.max(1, Math.round(expectedDemand(s) * (isWeekend(day) ? WEEKEND_BOOST : 1) * between(rng, 0.9, 1.1)));
  const cap = capacity(s);
  const served = Math.min(demand, maxServed(cap));
  const mood = moodFor(s, served, demand);
  const avgBill = averageBill(s);
  const revenue = served * avgBill;
  const ingredients = Math.round(served * menuAverages(s).cost);
  const wages = dailyWages(s);
  const rent = stageOf(s.stage).rent;
  const ratingAfter = clamp(s.rating + (moodStars(mood) - s.rating) * RATING_STEP, 0, 5);
  const fameAfter = Math.max(MIN_FAME, s.fame * (1 - FAME_DECAY) + served * (ratingAfter - 2.5) * FAME_PER_HAPPY_CUSTOMER - (demand - served) * FAME_LOST_PER_TURNED_AWAY);
  const cleanlinessAfter = clamp(s.cleanliness - served * DIRT_PER_CUSTOMER + s.cleaners * CLEANING_PER_CLEANER + OWNER_WIPES, 0, 1);
  const royalties = totalRoyalties(s);
  return {
    day, demand, served, lost: demand - served, limit: served < demand ? tightestLimit(cap) : "none", avgBill,
    revenue, ingredients, wages, rent, royalties, profit: revenue + royalties - ingredients - wages - rent, mood,
    ratingBefore: s.rating, ratingAfter, fameBefore: s.fame, fameAfter, cleanlinessAfter,
    inspection: judgeInspection(s, mood, ratingAfter),
  };
}

/**
 * Books a finished day. Revenue may already have been paid out customer by customer,
 * so only the part not yet credited is added here.
 */
export function closeDay(s: GameState, r: DayResult, alreadyCredited = 0): void {
  s.day = r.day;
  s.cash += r.revenue - alreadyCredited + r.royalties - r.ingredients - r.wages - r.rent;
  s.rating = r.ratingAfter;
  s.brandHappiness = nextBrandHappiness(s, r.ratingAfter);
  s.fame = r.fameAfter;
  s.cleanliness = r.cleanlinessAfter;
  s.totals = { customers: s.totals.customers + r.served, revenue: s.totals.revenue + r.revenue };
  s.bestDayProfit = Math.max(s.bestDayProfit, r.profit);
  s.history = [...s.history, r].slice(-MAX_HISTORY);
  applyInspection(s, r);
}
