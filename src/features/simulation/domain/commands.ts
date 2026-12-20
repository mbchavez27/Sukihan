import { CITIES, FORMATS, MAX_MENU_SIZE, getCity, getTech, type CityId, type DishId, type FormatId, type IngredientTier, type IslandGroup, type MarketingLevel, type TechId } from "@/features/game-data";
import { clamp, peso } from "@/lib/format";
import { hasTech, type Branch, type GameState, type Speed, type StaffRole } from "../state/game-state";
import { MAX_LEVEL, branchLabel, newBranch, openingCost, upgradeCost } from "./branch.domain";
import { LOAN_STEP, creditLimit } from "./finance.domain";
import { addNews } from "./news.domain";
import { hireWorker, letGoWorker } from "./staffing.domain";

/** Every player action returns whether it worked and, if not, why in plain words. */
export type CommandResult = { readonly ok: true; readonly message?: string } | { readonly ok: false; readonly reason: string };
const ok = (message?: string): CommandResult => ({ ok: true, message });
const no = (reason: string): CommandResult => ({ ok: false, reason });

export const HUB_COST = 1_500_000;
export const SOCIAL_CAMPAIGN_COST = 60_000;
export const TV_CAMPAIGN_COST = 2_500_000;
export const FRANCHISE_MIN_AWARENESS = 0.25;
const NOT_ENOUGH = "Not enough cash. Try a bank loan in Finance.";

function pay(s: GameState, amount: number): boolean {
  if (s.cash < amount) return false;
  s.cash -= amount;
  return true;
}

export function canBuildFormat(s: GameState, format: FormatId): boolean {
  const req = FORMATS[format].requires;
  return !req || hasTech(s, req);
}

export function openBranch(s: GameState, city: CityId, format: FormatId): CommandResult {
  if (!canBuildFormat(s, format)) return no(`Research ${getTech(FORMATS[format].requires ?? "diner").name} first.`);
  if (!pay(s, openingCost(format, city))) return no(NOT_ENOUGH);
  s.branches.push(newBranch(s, city, format, false));
  if (!s.awareness[city]) s.awareness[city] = 0.05;
  addNews(s, `Opened a ${FORMATS[format].name} in ${getCity(city).name}!`, "good");
  return ok();
}

export function franchiseBranch(s: GameState, city: CityId, format: FormatId): CommandResult {
  if (!hasTech(s, "franchise")) return no("Research the Franchise Program first.");
  if (!canBuildFormat(s, format)) return no("Unlock this format first.");
  if ((s.awareness[city] ?? 0) < FRANCHISE_MIN_AWARENESS) return no("Franchisees want a city where at least 25% know your brand.");
  const fee = Math.round(openingCost(format, city) * 0.2);
  s.cash += fee;
  s.branches.push(newBranch(s, city, format, true));
  addNews(s, `Franchise ${FORMATS[format].name} opened in ${getCity(city).name}. +${peso(fee)} fee.`, "good");
  return ok();
}

export function closeBranch(s: GameState, branchId: number): CommandResult {
  const b = s.branches.find((x) => x.id === branchId);
  if (!b) return no("That branch no longer exists.");
  const salvage = b.franchise ? 0 : Math.round(FORMATS[b.format].buildCost * 0.4);
  addNews(s, `${branchLabel(s, b)} closed.`);
  s.cash += salvage;
  s.branches = s.branches.filter((x) => x.id !== branchId);
  return ok();
}

export const hire = (s: GameState, b: Branch, role: StaffRole): CommandResult => (hireWorker(s, b, role) ? ok() : no("Cannot hire: no cash or the team is full."));
export const letGo = (s: GameState, b: Branch, role: StaffRole): CommandResult => (letGoWorker(s, b, role) ? ok() : no("This role needs at least that many people."));
export function toggleManager(b: Branch): CommandResult { b.manager = !b.manager; return ok(); }
export function setMarketing(b: Branch, level: MarketingLevel): CommandResult { b.marketing = level; return ok(); }

export function upgradeBranch(s: GameState, b: Branch, kind: "seat" | "kitchen"): CommandResult {
  const level = kind === "seat" ? b.seatLevel : b.kitchenLevel;
  if (level >= MAX_LEVEL) return no("Already at max level.");
  if (!pay(s, upgradeCost(b, kind))) return no(NOT_ENOUGH);
  if (kind === "seat") b.seatLevel += 1; else b.kitchenLevel += 1;
  return ok(`Upgraded to Lv ${level + 1}.`);
}

export function buildHub(s: GameState, group: IslandGroup): CommandResult {
  if (s.hubs[group]) return no("This island group already has a hub.");
  if (!pay(s, HUB_COST)) return no(NOT_ENOUGH);
  s.hubs[group] = true;
  addNews(s, `Distribution hub built in ${group}. Food there is no longer 25% pricier.`, "good");
  return ok();
}

export function toggleDish(s: GameState, dish: DishId): CommandResult {
  if (!s.unlockedDishes.includes(dish)) return no("Research this dish first.");
  if (s.menu.includes(dish)) {
    if (s.menu.length <= 1) return no("Your menu needs at least one dish.");
    s.menu = s.menu.filter((d) => d !== dish);
    return ok();
  }
  if (s.menu.length >= MAX_MENU_SIZE) return no(`Menu is full (${MAX_MENU_SIZE} dishes).`);
  s.menu = [...s.menu, dish];
  return ok();
}

export const setPriceFactor = (s: GameState, f: number) => { s.priceFactor = clamp(f, 0.6, 1.8); };
export const setWageFactor = (s: GameState, f: number) => { s.wageFactor = clamp(f, 0.8, 1.5); };
export const setTier = (s: GameState, t: IngredientTier) => { s.tier = t; };
export const setSpeed = (s: GameState, speed: Speed) => { s.speed = speed; };

export type ResearchStatus = "done" | "active" | "available" | "locked";
export function researchStatus(s: GameState, id: TechId): ResearchStatus {
  if (hasTech(s, id)) return "done";
  if (s.research.current === id) return "active";
  return getTech(id).requires.every((r) => hasTech(s, r)) ? "available" : "locked";
}

export function startResearch(s: GameState, id: TechId): CommandResult {
  if (s.research.current) return no("The test kitchen is busy.");
  if (researchStatus(s, id) !== "available") return no("Finish the required research first.");
  if (!pay(s, getTech(id).cost)) return no(NOT_ENOUGH);
  s.research = { done: s.research.done, current: id, progress: 0 };
  return ok(`Researching ${getTech(id).name}.`);
}

export function borrow(s: GameState): CommandResult {
  if (s.loan + LOAN_STEP > creditLimit(s)) return no("Bank says no: over your credit limit.");
  s.loan += LOAN_STEP; s.cash += LOAN_STEP;
  return ok();
}
export function repay(s: GameState): CommandResult {
  const amount = Math.min(LOAN_STEP, s.loan);
  if (amount <= 0) return no("You have no loan.");
  if (!pay(s, amount)) return no(NOT_ENOUGH);
  s.loan -= amount;
  return ok();
}

export function runSocialCampaign(s: GameState): CommandResult {
  if (!pay(s, SOCIAL_CAMPAIGN_COST)) return no(NOT_ENOUGH);
  const present = new Set(s.branches.map((b) => b.city));
  const groups = new Set(s.branches.map((b) => getCity(b.city).group));
  for (const c of CITIES) {
    const gain = present.has(c.id) ? 0.06 : groups.has(c.group) ? 0.02 : 0;
    s.awareness[c.id] = clamp((s.awareness[c.id] ?? 0) + gain, 0, 1);
  }
  addNews(s, "Social media blitz launched.", "good");
  return ok();
}

export function runTvCampaign(s: GameState): CommandResult {
  if (!hasTech(s, "brand")) return no("Research Brand Studio first.");
  if (!pay(s, TV_CAMPAIGN_COST)) return no(NOT_ENOUGH);
  for (const c of CITIES) s.awareness[c.id] = clamp((s.awareness[c.id] ?? 0) + 0.15, 0, 1);
  addNews(s, `National TV ad aired! Everyone knows ${s.brand}.`, "good");
  return ok();
}
