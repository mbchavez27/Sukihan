import { FORMATS, getCity, isDeliveryOnly, type CityId, type FormatId } from "@/features/game-data";
import { hasTech, type Branch, type GameState, type StaffRole } from "../state/game-state";
import type { MenuStats } from "./menu.domain";

export const MAX_LEVEL = 5;
export const MAX_STAFF_PER_ROLE = 30;
export const HIRE_FEE = 2000;
export const SEVERANCE = 3000;
export const MANAGER_DAILY_PAY = 1800;
export const BASE_DAILY_WAGE = 610;
/** Customers also order rice and drinks, so the bill beats the average dish price. */
export const TICKET_MARKUP = 1.3;
/** Stand-in capacity for roles a format doesn't need. Finite, so it survives JSON saves (Infinity becomes null). */
export const UNLIMITED_CAPACITY = 1e9;

export function seatCount(b: Pick<Branch, "format" | "seatLevel">): number {
  const f = FORMATS[b.format];
  return f.layout === "seated" ? f.seats + f.seatsPerLevel * (b.seatLevel - 1) : 0;
}

export function seatCapacity(b: Pick<Branch, "format" | "seatLevel">): number {
  const f = FORMATS[b.format];
  return f.layout === "seated" ? seatCount(b) * f.turnsPerDay : f.ordersPerDay * (1 + 0.5 * (b.seatLevel - 1));
}

export function openingCost(format: FormatId, city: CityId): number {
  return Math.round(FORMATS[format].buildCost * (0.7 + 0.3 * getCity(city).rentLevel));
}

export const upgradeCost = (b: Branch, kind: "seat" | "kitchen"): number => {
  const f = FORMATS[b.format];
  return kind === "seat" ? Math.round(f.buildCost * 0.15 * b.seatLevel) : Math.round(f.buildCost * 0.2 * b.kitchenLevel);
};

export function wagePerStaff(s: GameState, b: Branch): number {
  return BASE_DAILY_WAGE * (0.6 + 0.4 * getCity(b.city).wealth) * s.wageFactor * (b.format === "fine" ? 1.5 : 1);
}

export interface Capacities {
  readonly perCook: number;
  readonly perServer: number;
  readonly cook: number;
  readonly server: number;
  readonly seat: number;
}

export function capacities(s: GameState, b: Branch, menu: MenuStats): Capacities {
  const f = FORMATS[b.format];
  const kitchen = 1 + 0.25 * (b.kitchenLevel - 1);
  const moraleFactor = 0.75 + 0.35 * b.morale;
  const perCook = (40 + b.cookSkill * 30) * kitchen * (hasTech(s, "automation") ? 1.2 : 1) * menu.kitchenLoad * moraleFactor * f.cookSpeed;
  const perServer = (50 + b.serverSkill * 30) * (hasTech(s, "pos") ? 1.15 : 1) * moraleFactor * f.serverSpeed;
  return {
    perCook, perServer,
    cook: b.cooks * perCook,
    server: isDeliveryOnly(f) ? UNLIMITED_CAPACITY : b.servers * perServer,
    seat: seatCapacity(b),
  };
}

export function minimumStaff(b: Branch, role: StaffRole): number {
  if (role === "cleaners") return 0;
  if (role === "servers" && isDeliveryOnly(FORMATS[b.format])) return 0;
  return 1;
}

export function branchLabel(s: GameState, b: Branch): string {
  const same = s.branches.filter((x) => x.city === b.city);
  const name = getCity(b.city).name;
  return same.length > 1 ? `${name} #${same.indexOf(b) + 1}` : name;
}

export function newBranch(s: GameState, city: CityId, format: FormatId, franchise: boolean): Branch {
  const staff = FORMATS[format].startingStaff;
  return {
    id: s.nextBranchId++, city, format, franchise, openedDay: s.day,
    seatLevel: 1, kitchenLevel: 1, ...staff, cookSkill: 0.3, serverSkill: 0.3, morale: 0.7, cleanliness: 0.9, rating: 3,
    marketing: 0, manager: franchise, rentFactor: 1,
  };
}

export const ownedBranches = (s: GameState): Branch[] => s.branches.filter((b) => !b.franchise);

export function branchCountByCity(s: GameState): Partial<Record<CityId, number>> {
  const counts: Partial<Record<CityId, number>> = {};
  for (const b of s.branches) counts[b.city] = (counts[b.city] ?? 0) + 1;
  return counts;
}
