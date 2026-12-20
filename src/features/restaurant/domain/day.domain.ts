import { clamp } from "@/lib/format";
import { between, type Rng } from "@/lib/rng";
import { MAX_HISTORY, addNews, type DayResult, type GameState, type Mishap, type ServiceReport } from "../state/game-state";
import { endShift } from "./chefs.domain";
import { PRICE_LEVELS, PALENGKE_COST, PALENGKE_TASTE, autoPrep, platesAvailable, rememberSpecial, specialBoost, weatherFactor, type Prep } from "./prep.domain";
import { serviceMoney } from "./requests.domain";
import { dayDemandFactor } from "./calendar.domain";
import { mishapNews, trackStrikes } from "./losing.domain";
import { nextBrandHappiness, totalRoyalties } from "./franchise.domain";
import { applyInspection, judgeInspection } from "./spoons.domain";
import { averageBill, capacity, dailyWages, expectedDemand, maxServed, menuAverages, moodFor, moodStars, tightestLimit } from "./restaurant.domain";
import { stageOf } from "./stages";

const DIRT_PER_CUSTOMER = 0.0075;
const CLEANING_PER_CLEANER = 0.5;
const OWNER_WIPES = 0.08;
const RATING_STEP = 0.25;
const FAME_PER_HAPPY_CUSTOMER = 0.04;
const FAME_DECAY = 0.01;
/** People turned away grumble to friends; this keeps fame from running far past what you can serve. */
const FAME_LOST_PER_TURNED_AWAY = 0.035;
const MIN_FAME = 5;

const FINE_CHANCE = 0.35;
const DIRTY_FOR_FINES = 0.35;
const FINE_STAR_HIT = 0.3;
/** Bad luck for the day. Typhoons come from last night's forecast; fines hit dirty places after the first week. */
function rollMishap(s: GameState, rng: Rng): Mishap | undefined {
  if (s.forecast) return s.forecast;
  if (s.day >= 7 && s.cleanliness < DIRTY_FOR_FINES && rng() < FINE_CHANCE) return { kind: "health-fine", fine: 1500 * (s.stage + 1) };
  return undefined;
}

/**
 * Plans the next day from the restaurant as it stands at opening time.
 * Pure: it reads the state and returns what will happen; `closeDay` books it.
 */
export function planDay(s: GameState, rng: Rng, prep: Prep = autoPrep(s)): DayResult {
  const day = s.day + 1;
  const mishap = rollMishap(s, rng);
  const fine = mishap?.kind === "health-fine" ? mishap.fine : 0;
  const boost = specialBoost(s, prep.special);
  const price = prep.price ?? s.priceLevel;
  const level = PRICE_LEVELS[price];
  const demand = Math.max(1, Math.round(expectedDemand(s) * dayDemandFactor(day) * weatherFactor(mishap) * (1 + boost) * level.demand * between(rng, 0.9, 1.1)));
  const cap = capacity(s);
  const canServe = Math.min(demand, maxServed(cap));
  const market = prep.market === "palengke" && s.marketStock > 0 ? "palengke" : "supplier";
  const prepared = Math.max(0, Math.min(Math.round(prep.plates), platesAvailable(s, market)));
  const served = Math.min(canServe, prepared);
  const soldOut = canServe - served;
  const base = moodFor(s, served, demand);
  // A good special makes the food feel better; selling out disappoints people even more than a line.
  const mood = { ...base, taste: clamp(base.taste + boost * 0.5 + (market === "palengke" ? PALENGKE_TASTE : 0), 0, 1), waiting: clamp(base.waiting - (soldOut / Math.max(1, demand)) * 0.5, 0, 1) };
  const avgBill = Math.round(averageBill(s) * level.bill);
  const revenue = served * avgBill;
  const ingredients = Math.round(prepared * menuAverages(s).cost * (market === "palengke" ? PALENGKE_COST : 1));
  const wages = dailyWages(s);
  const rent = stageOf(s.stage).rent;
  const ratingAfter = clamp(s.rating + (moodStars(mood) - s.rating) * RATING_STEP - (fine ? FINE_STAR_HIT : 0), 0, 5);
  const fameAfter = Math.max(MIN_FAME, s.fame * (1 - FAME_DECAY) + served * (ratingAfter - 2.5) * FAME_PER_HAPPY_CUSTOMER - (demand - served) * FAME_LOST_PER_TURNED_AWAY);
  const cleanlinessAfter = clamp(s.cleanliness - served * DIRT_PER_CUSTOMER + s.cleaners * CLEANING_PER_CLEANER + OWNER_WIPES, 0, 1);
  const royalties = totalRoyalties(s);
  return {
    day, demand, served, lost: demand - served, limit: canServe < demand ? tightestLimit(cap) : "none", avgBill,
    prepared, soldOut, wasted: prepared - served, market, price,
    chefsOff: s.chefs.flatMap((c) => (c.off ? [{ id: c.id, off: c.off }] : [])), special: prep.special && s.dishes.includes(prep.special) ? prep.special : undefined,
    revenue, ingredients, wages, rent, royalties, profit: revenue + royalties - ingredients - wages - rent - fine, mood,
    ratingBefore: s.rating, ratingAfter, fameBefore: s.fame, fameAfter, cleanlinessAfter,
    inspection: judgeInspection(s, mood, ratingAfter),
    mishap,
  };
}

/**
 * Books a finished day. Revenue may already have been paid out customer by customer,
 * so only the part not yet credited is added here.
 */
export function closeDay(s: GameState, planned: DayResult, alreadyCredited = 0, service?: ServiceReport): DayResult {
  const extra = service ? serviceMoney(service) : 0;
  const r: DayResult = service
    ? { ...planned, service, profit: planned.profit + extra, ratingAfter: clamp(planned.ratingAfter + service.stars, 0, 5), fameAfter: Math.max(MIN_FAME, planned.fameAfter + service.fame), cleanlinessAfter: clamp(planned.cleanlinessAfter + service.cleanliness, 0, 1) }
    : planned;
  s.day = r.day;
  s.cash += r.revenue - alreadyCredited + r.royalties - r.ingredients - r.wages - r.rent - (r.mishap?.kind === "health-fine" ? r.mishap.fine : 0) + extra;
  s.rating = r.ratingAfter;
  s.brandHappiness = nextBrandHappiness(s, r.ratingAfter);
  s.fame = r.fameAfter;
  s.cleanliness = r.cleanlinessAfter;
  s.totals = { customers: s.totals.customers + r.served - (service?.walkouts ?? 0), revenue: s.totals.revenue + r.revenue };
  s.bestDayProfit = Math.max(s.bestDayProfit, r.profit);
  s.history = [...s.history, r].slice(-MAX_HISTORY);
  s.forecast = undefined;
  rememberSpecial(s, r.special);
  s.priceLevel = r.price;
  endShift(s, r.served / Math.max(1, capacity(s).kitchen), r.chefsOff);
  applyInspection(s, r);
  const news = mishapNews(r);
  if (news) addNews(s, news, "bad");
  trackStrikes(s);
  return r;
}
