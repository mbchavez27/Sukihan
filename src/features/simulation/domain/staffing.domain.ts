import { FORMATS, isDeliveryOnly } from "@/features/game-data";
import { clamp } from "@/lib/format";
import type { Branch, GameState, StaffRole } from "../state/game-state";
import { HIRE_FEE, MAX_STAFF_PER_ROLE, SEVERANCE, capacities, minimumStaff } from "./branch.domain";
import type { MenuStats } from "./menu.domain";

const NEW_HIRE_SKILL = 0.25;

/** Adds one worker. New hires pull the role's average skill down a little. */
export function hireWorker(s: GameState, b: Branch, role: StaffRole): boolean {
  if (b[role] >= MAX_STAFF_PER_ROLE) return false;
  if (!b.franchise) {
    if (s.cash < HIRE_FEE) return false;
    s.cash -= HIRE_FEE;
  }
  const n = b[role];
  if (role === "cooks") b.cookSkill = (b.cookSkill * n + NEW_HIRE_SKILL) / (n + 1);
  if (role === "servers") b.serverSkill = (b.serverSkill * n + NEW_HIRE_SKILL) / (n + 1);
  b[role] = n + 1;
  return true;
}

export function letGoWorker(s: GameState, b: Branch, role: StaffRole): boolean {
  if (b[role] <= minimumStaff(b, role)) return false;
  b[role] -= 1;
  if (!b.franchise) s.cash -= SEVERANCE;
  return true;
}

/** Daily dirt from customers, and how much one cleaner removes. */
export const dirtPerCustomer = 0.0006;
export const cleaningPerCleaner = (morale: number): number => 0.09 * (0.6 + 0.4 * morale);

/** A manager moves each role one worker per day toward what yesterday's demand needed. */
export function managerAdjustStaff(s: GameState, b: Branch, menu: MenuStats): void {
  const caps = capacities(s, b, menu);
  const wanted = Math.min((b.yesterday?.demand ?? 60) * 1.08, caps.seat);
  const step = (role: StaffRole, target: number) => {
    if (b[role] < target) hireWorker(s, b, role);
    else if (b[role] > target + 1) letGoWorker(s, b, role);
  };
  step("cooks", clamp(Math.ceil(wanted / caps.perCook), 1, MAX_STAFF_PER_ROLE));
  if (!isDeliveryOnly(FORMATS[b.format])) step("servers", clamp(Math.ceil(wanted / caps.perServer), 1, MAX_STAFF_PER_ROLE));
  const served = b.yesterday?.served ?? wanted;
  const cleanersNeeded = Math.ceil((served * dirtPerCustomer + 0.02) / cleaningPerCleaner(b.morale)) + (b.cleanliness < 0.7 ? 1 : 0);
  step("cleaners", clamp(cleanersNeeded, 1, MAX_STAFF_PER_ROLE));
}
