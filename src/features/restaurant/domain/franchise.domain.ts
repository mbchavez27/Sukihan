import { CITIES, getCity, type CityId, type IslandGroup } from "@/features/game-data";
import { clamp, peso } from "@/lib/format";
import { addNews, type GameState } from "../state/game-state";
import type { CommandResult } from "./shop.domain";

export const FRANCHISE_BASE_COST = 180_000;
/** Royalty per thousand residents per day at 5-star brand happiness. */
const ROYALTY_PER_THOUSAND = 6;
/** Opening a branch stretches your team; happiness dips right away. */
const OPENING_DIP = 0.15;
const DRIFT = 0.08;
const PER_BRANCH_STRAIN = 0.04;
const PER_TRAINING = 0.15;
export const MAX_TRAINING = 6;

/** Regions open up as the chain grows: Luzon first, then Visayas, then Mindanao. */
export const REGION_UNLOCKS: Readonly<Record<IslandGroup, number>> = { Luzon: 0, Visayas: 4, Mindanao: 9 };

export const franchiseUnlocked = (s: GameState): boolean => s.stage >= 2 && s.goalsDone.includes("restaurant");
export const hasBranch = (s: GameState, city: CityId): boolean => s.franchises.some((f) => f.city === city);
export const regionOpen = (s: GameState, group: IslandGroup): boolean => s.franchises.length >= REGION_UNLOCKS[group];

export function franchiseCost(s: GameState, city: CityId): number {
  const c = getCity(city);
  return Math.round((FRANCHISE_BASE_COST * (0.6 + 0.4 * c.rentLevel) * (1 + 0.06 * s.franchises.length)) / 1000) * 1000;
}

export type FranchiseStatus = "open" | "available" | "region-locked" | "locked";
export function franchiseStatus(s: GameState, city: CityId): FranchiseStatus {
  if (hasBranch(s, city)) return "open";
  if (!franchiseUnlocked(s)) return "locked";
  return regionOpen(s, getCity(city).group) ? "available" : "region-locked";
}

/** Daily money one branch sends home. */
export function branchRoyalty(s: GameState, city: CityId): number {
  return Math.round(getCity(city).population * ROYALTY_PER_THOUSAND * (s.brandHappiness / 5) * (1 + Math.min(s.fame, 2000) / 1000));
}

export const totalRoyalties = (s: GameState): number => s.franchises.reduce((sum, f) => sum + branchRoyalty(s, f.city), 0);

export function openFranchise(s: GameState, city: CityId): CommandResult {
  const status = franchiseStatus(s, city);
  if (status === "open") return { ok: false, reason: "You already have a branch here." };
  if (status === "locked") return { ok: false, reason: "Franchising opens once you move into a Restaurant." };
  if (status === "region-locked") return { ok: false, reason: `Open ${REGION_UNLOCKS[getCity(city).group]} branches first to reach ${getCity(city).group}.` };
  const cost = franchiseCost(s, city);
  if (s.cash < cost) return { ok: false, reason: `Not enough money. You need ${peso(cost - s.cash)} more.` };
  if (!s.franchises.length) s.brandHappiness = s.rating;
  s.cash -= cost;
  s.franchises = [...s.franchises, { city, openedDay: s.day }];
  s.brandHappiness = clamp(s.brandHappiness - OPENING_DIP, 0, 5);
  addNews(s, `${s.brand} opened in ${getCity(city).name}!`, "good");
  return { ok: true, message: `Opened in ${getCity(city).name}!` };
}

export const trainingCost = (s: GameState): number => Math.round((40_000 * 1.6 ** s.trainingLevel) / 1000) * 1000;

export function trainFranchisees(s: GameState): CommandResult {
  if (!s.franchises.length) return { ok: false, reason: "Open a branch first." };
  if (s.trainingLevel >= MAX_TRAINING) return { ok: false, reason: "Your training program is already the best." };
  const cost = trainingCost(s);
  if (s.cash < cost) return { ok: false, reason: `Not enough money. You need ${peso(cost - s.cash)} more.` };
  s.cash -= cost;
  s.trainingLevel += 1;
  s.brandHappiness = clamp(s.brandHappiness + 0.3, 0, 5);
  return { ok: true, message: "Franchisees trained. Branches got happier." };
}

/** Where brand happiness is heading: your own stars, minus strain from size, plus training. */
export const brandTarget = (s: GameState, flagshipStars: number): number =>
  clamp(flagshipStars - s.franchises.length * PER_BRANCH_STRAIN + s.trainingLevel * PER_TRAINING, 0, 5);

/** Brand happiness after one more day. */
export const nextBrandHappiness = (s: GameState, flagshipStars: number): number =>
  s.franchises.length ? clamp(s.brandHappiness + (brandTarget(s, flagshipStars) - s.brandHappiness) * DRIFT, 0, 5) : s.brandHappiness;

export const ALL_CITIES = CITIES.length;
