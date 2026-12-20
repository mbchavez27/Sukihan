import { CITIES, FORMATS, INGREDIENT_TIERS, ISLAND_GROUPS, LOCAL_MARKETING, getCity, getTech, idealPlatePrice, isDeliveryOnly } from "@/features/game-data";
import { clamp } from "@/lib/format";
import { between, pickOne, type Rng } from "@/lib/rng";
import { MAX_HISTORY, hasTech, homeGroup, type Bottleneck, type Branch, type BranchDay, type DayLedger, type GameState } from "../state/game-state";
import { MANAGER_DAILY_PAY, TICKET_MARKUP, branchCountByCity, branchLabel, capacities, ownedBranches, wagePerStaff } from "./branch.domain";
import { seasonFactor } from "./calendar.domain";
import { LOAN_DAILY_RATE, OVERDRAFT_DAILY_RATE } from "./finance.domain";
import { menuStats, priceFit, type MenuStats } from "./menu.domain";
import { addNews } from "./news.domain";
import { cleaningPerCleaner, dirtPerCustomer, managerAdjustStaff } from "./staffing.domain";

/** Share of a city's residents who eat out at a given restaurant on a given day, before modifiers. */
const DINERS_PER_RESIDENT = 0.0006;
export const ROYALTY_RATE = 0.08;
export const HUB_DAILY_UPKEEP = 3000;
export const NO_HUB_FOOD_PENALTY = 1.25;

function modifierFactor(s: GameState, kind: "demand" | "food", b: Branch): number {
  const group = getCity(b.city).group;
  return s.modifiers
    .filter((m) => m.kind === kind && m.untilDay >= s.day && (!m.group || m.group === group) && (!m.city || m.city === b.city))
    .reduce((f, m) => f * m.factor, 1);
}

export function dailyDemand(s: GameState, b: Branch, menu: MenuStats, branchesInCity: number, rng: Rng): number {
  const city = getCity(b.city), f = FORMATS[b.format];
  const share = b.format === "fine" ? f.demandShare * city.wealth ** 2 : f.demandShare;
  const awareness = 0.25 + 0.75 * (s.awareness[b.city] ?? 0);
  const ratingPull = 0.4 + (b.rating / 5) * 0.9;
  const fit = priceFit(menu.averagePrice * s.priceFactor, idealPlatePrice(city));
  const rivals = 1 - clamp(city.competition + (s.competitionBonus[b.city] ?? 0), 0, 0.95) * 0.45;
  const marketing = 1 + LOCAL_MARKETING[b.marketing].demandBoost;
  const delivery = isDeliveryOnly(f) ? 1 : hasTech(s, "delivery") ? 1.18 : 1;
  const loyalty = hasTech(s, "loyalty") ? 1.06 : 1;
  const base = city.population * 1000 * DINERS_PER_RESIDENT * share * awareness * ratingPull * fit * menu.appeal * rivals
    * seasonFactor(s.day) * marketing * delivery * loyalty * modifierFactor(s, "demand", b) / Math.sqrt(branchesInCity);
  return Math.max(0, Math.round(base * between(rng, 0.9, 1.1)));
}

function findBottleneck(served: number, demand: number, cap: number, c: { seat: number; cook: number }, counter: boolean): Bottleneck {
  if (served >= demand) return "demand";
  if (cap === Math.floor(c.seat)) return counter ? "counter" : "seats";
  if (cap === Math.floor(c.cook)) return "cooks";
  return "servers";
}

export function simulateBranch(s: GameState, b: Branch, menu: MenuStats, branchesInCity: number, rng: Rng): BranchDay {
  const city = getCity(b.city), f = FORMATS[b.format];
  if (b.manager) managerAdjustStaff(s, b, menu);

  const demand = dailyDemand(s, b, menu, branchesInCity, rng);
  const c = capacities(s, b, menu);
  const cap = Math.floor(Math.min(c.seat, c.cook, c.server));
  const served = Math.min(demand, cap);
  const bottleneck = findBottleneck(served, demand, cap, c, f.layout === "counter");

  const ticket = menu.averagePrice * s.priceFactor * f.priceMultiplier * TICKET_MARKUP;
  const revenue = served * ticket;
  const fees = isDeliveryOnly(f) ? revenue * 0.18 : hasTech(s, "delivery") ? revenue * 0.03 : 0;
  const food = served * menu.averageCost * f.priceMultiplier * INGREDIENT_TIERS[s.tier].costFactor
    * (hasTech(s, "commissary") ? 0.88 : 1) * (s.hubs[city.group] ? 1 : NO_HUB_FOOD_PENALTY) * modifierFactor(s, "food", b);
  const wages = (b.cooks + b.servers + b.cleaners) * wagePerStaff(s, b) + (b.manager && !b.franchise ? MANAGER_DAILY_PAY : 0);
  const rent = f.baseRent * city.rentLevel * b.rentFactor;
  const utilities = f.baseRent * 0.12 + served * 3;
  const marketing = LOCAL_MARKETING[b.marketing].dailyCost;
  const profit = revenue - fees - food - wages - rent - utilities - marketing;

  const fit = priceFit(menu.averagePrice * s.priceFactor, idealPlatePrice(city));
  let foodScore = clamp(0.2 + INGREDIENT_TIERS[s.tier].quality * 0.4 + b.cookSkill * 0.25 + (b.kitchenLevel - 1) * 0.04 + (menu.appeal - 1) * 0.5, 0, 1);
  if (b.format === "fine" && s.tier !== "premium") foodScore *= 0.72;
  const serverLoad = isDeliveryOnly(f) ? 0.5 : clamp(served / Math.max(1, c.server), 0, 1);
  const service = clamp((0.25 + b.serverSkill * 0.45 + (1 - serverLoad) * 0.3) * (0.7 + 0.3 * b.morale), 0, 1);
  const value = clamp(fit / 1.2, 0, 1);
  const waiting = demand ? 0.4 + 0.6 * Math.min(1, cap / demand) : 1;
  const scores = { food: foodScore, service, cleanliness: b.cleanliness, value, waiting };
  const satisfaction = served ? 5 * (0.35 * foodScore + 0.2 * service + 0.15 * b.cleanliness + 0.18 * value + 0.12 * waiting) : b.rating;

  b.rating = clamp(b.rating + (satisfaction - b.rating) * 0.05, 0, 5);
  b.cleanliness = clamp(b.cleanliness + b.cleaners * cleaningPerCleaner(b.morale) - served * dirtPerCustomer - 0.02, 0, 1);
  const learning = hasTech(s, "training") ? 0.008 : 0.004;
  b.cookSkill += (1 - b.cookSkill) * learning;
  b.serverSkill += (1 - b.serverSkill) * learning;
  const workload = served / Math.max(1, Math.min(c.cook, c.server));
  const moraleTarget = clamp(0.65 + (s.wageFactor - 1) * 1.1 - Math.max(0, workload - 0.8) * 1.2 + (hasTech(s, "training") ? 0.05 : 0), 0, 1);
  b.morale = clamp(b.morale + (moraleTarget - b.morale) * 0.06, 0, 1);
  if (!b.franchise && b.morale < 0.35 && rng() < 0.08) {
    const role = pickOne(rng, ["cooks", "servers", "cleaners"] as const);
    const floor = role === "cleaners" || (role === "servers" && isDeliveryOnly(f)) ? 0 : 1;
    if (b[role] > floor) {
      b[role] -= 1;
      addNews(s, `A tired worker quit at ${branchLabel(s, b)}. Morale is low.`, "bad");
    }
  }

  const day: BranchDay = { demand, served, seatCapacity: c.seat, cookCapacity: c.cook, serverCapacity: c.server, bottleneck, revenue, profit, food, wages, rent, utilities, fees, marketing, satisfaction, scores, ticket };
  b.yesterday = day;
  return day;
}

function updateAwareness(s: GameState): void {
  const counts = branchCountByCity(s);
  const present = Object.keys(counts);
  const perGroup = new Map<string, number>();
  for (const id of present) {
    const g = CITIES.find((c) => c.id === id)?.group;
    if (g) perGroup.set(g, (perGroup.get(g) ?? 0) + 1);
  }
  const decay = hasTech(s, "loyalty") ? 0.002 : 0.004;
  for (const city of CITIES) {
    const a = s.awareness[city.id] ?? 0;
    const here = s.branches.filter((b) => b.city === city.id);
    let gain = 0.00012 * (perGroup.get(city.group) ?? 0) + 0.00004 * present.length;
    if (here.length) {
      const rating = here.reduce((sum, b) => sum + b.rating, 0) / here.length;
      gain += 0.0025 * Math.sqrt(here.length) * (rating - 1.5) / 3.5;
      for (const b of here) gain += LOCAL_MARKETING[b.marketing].awarenessGain;
    }
    s.awareness[city.id] = clamp(a + gain - a * decay, 0, 1);
  }
}

function advanceResearch(s: GameState): void {
  const current = s.research.current;
  if (!current) return;
  s.research.progress += 1;
  const tech = getTech(current);
  if (s.research.progress < tech.days) return;
  s.research.done.push(current);
  for (const d of tech.unlocksDishes) if (!s.unlockedDishes.includes(d)) s.unlockedDishes.push(d);
  s.research = { done: s.research.done, progress: 0 };
  addNews(s, `Research complete: ${tech.name}. ${tech.description}`, "good");
}

/** Runs one day for the whole chain and books the money. */
export function simulateDay(s: GameState, rng: Rng): DayLedger {
  s.day += 1;
  const menu = menuStats(s.menu);
  const counts = branchCountByCity(s);
  let revenue = 0, royalties = 0, fees = 0, food = 0, wages = 0, rent = 0, utilities = 0, marketing = 0, customers = 0;
  for (const b of s.branches) {
    const d = simulateBranch(s, b, menu, counts[b.city] ?? 1, rng);
    customers += d.served;
    if (b.franchise) { royalties += d.revenue * ROYALTY_RATE; continue; }
    revenue += d.revenue; fees += d.fees; food += d.food; wages += d.wages; rent += d.rent; utilities += d.utilities; marketing += d.marketing;
  }
  const owned = ownedBranches(s).length;
  const hq = owned > 1 ? Math.round(400 * owned ** 1.15) : 0;
  const hubs = ISLAND_GROUPS.filter((g) => s.hubs[g] && g !== homeGroup(s)).length * HUB_DAILY_UPKEEP;
  const interest = s.loan * LOAN_DAILY_RATE + (s.cash < 0 ? -s.cash * OVERDRAFT_DAILY_RATE : 0);
  const profit = revenue - fees - food - wages - rent - utilities - marketing + royalties - hq - hubs - interest;

  s.cash += profit;
  s.bestDayProfit = Math.max(s.bestDayProfit, profit);
  s.totals = { customers: s.totals.customers + customers, revenue: s.totals.revenue + revenue + royalties };
  s.history = [...s.history, { day: s.day, revenue: revenue + royalties, profit, customers }].slice(-MAX_HISTORY);
  const ledger: DayLedger = { revenue, royalties, fees, food, wages, rent, utilities, marketing, hq, hubs, interest, profit, customers };
  s.lastLedger = ledger;

  updateAwareness(s);
  advanceResearch(s);
  s.modifiers = s.modifiers.filter((m) => m.untilDay >= s.day);
  return ledger;
}
