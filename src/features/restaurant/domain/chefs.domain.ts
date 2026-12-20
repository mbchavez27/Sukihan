import { clamp } from "@/lib/format";
import type { CommandResult } from "./shop.domain";
import { addNews, type Chef, type GameState } from "../state/game-state";

/**
 * The kitchen brigade. You never cook; your chefs do. Each extra stove comes with one chef.
 * Chefs get tired from busy days, so you rest them or send them to train.
 */
export const MAX_SKILL = 3;
export const TIRED = 0.3;
const CHEF_NAMES = ["Chef Lito", "Chef Ana", "Chef Bong", "Chef Tess", "Chef Migs", "Chef Joy", "Chef Ramon", "Chef Liza"] as const;

export const chefClassCost = (chef: Chef): number => 4000 * 2.5 ** (chef.skill - 1);

/** Gives every stove after the first (the owner's) a chef. Also fixes old saves. */
export function syncChefs(s: GameState): void {
  const want = Math.max(0, s.stoves - 1);
  while (s.chefs.length < want) {
    const i = s.chefs.length;
    s.chefs = [...s.chefs, { id: i, name: CHEF_NAMES[i % CHEF_NAMES.length] ?? "Chef", skill: 1, energy: 1 }];
  }
  if (s.chefs.length > want) s.chefs = s.chefs.slice(0, want);
}

export const onDuty = (s: GameState): Chef[] => s.chefs.filter((c) => !c.off);
export const isTired = (c: Chef): boolean => !c.off && c.energy < TIRED;

/** How many stoves are actually cooking today: the owner's, plus each chef who showed up (tired ones at half speed). */
export function workingStoves(s: GameState): number {
  const unnamed = Math.max(0, s.stoves - 1 - s.chefs.length);
  return 1 + unnamed + onDuty(s).reduce((sum, c) => sum + (c.energy < TIRED ? 0.5 : 1), 0);
}

/** Skilled, rested chefs make the food better. */
export function chefTaste(s: GameState): number {
  const crew = onDuty(s);
  if (crew.length === 0) return 0;
  return crew.reduce((sum, c) => sum + (c.skill - 1) * 0.04 - (c.energy < TIRED ? 0.04 : 0), 0) / Math.max(1, crew.length) * Math.min(1, crew.length / 2);
}

/** Give a chef tomorrow off. They come back fully rested. */
export function restChef(s: GameState, id: number): CommandResult {
  return setOff(s, id, "rest");
}

/** Send a chef to a cooking class tomorrow. They skip the day and come back better. */
export function trainChef(s: GameState, id: number): CommandResult {
  const chef = s.chefs.find((c) => c.id === id);
  if (!chef) return { ok: false, reason: "No such chef." };
  if (chef.skill >= MAX_SKILL) return { ok: false, reason: `${chef.name} is already a master.` };
  const cost = chefClassCost(chef);
  if (s.cash < cost) return { ok: false, reason: "Not enough cash." };
  const r = setOff(s, id, "train");
  if (r.ok) s.cash -= cost;
  return r;
}

/** Changes your mind: the chef works tomorrow after all (training fee comes back). */
export function callBack(s: GameState, id: number): CommandResult {
  const chef = s.chefs.find((c) => c.id === id);
  if (!chef?.off) return { ok: false, reason: "They're already working." };
  if (chef.off === "train") s.cash += chefClassCost(chef);
  s.chefs = s.chefs.map((c) => (c.id === id ? { ...c, off: undefined } : c));
  return { ok: true, message: `${chef.name} will work tomorrow.` };
}

function setOff(s: GameState, id: number, off: "rest" | "train"): CommandResult {
  const chef = s.chefs.find((c) => c.id === id);
  if (!chef) return { ok: false, reason: "No such chef." };
  if (chef.off) return { ok: false, reason: `${chef.name} already has tomorrow off.` };
  s.chefs = s.chefs.map((c) => (c.id === id ? { ...c, off } : c));
  return { ok: true, message: off === "rest" ? `${chef.name} gets tomorrow off.` : `${chef.name} is off to cooking class.` };
}

/**
 * After service: whoever worked gets tired (more so on busy days); whoever had the day off comes back.
 * `wasOff` is who was off when the day started, so a day off booked during service still counts for tomorrow.
 */
export function endShift(s: GameState, busy: number, wasOff: ReadonlyArray<{ id: number; off: "rest" | "train" }>): void {
  s.chefs = s.chefs.map((c) => {
    const off = wasOff.find((o) => o.id === c.id)?.off;
    if (off === "rest") return { ...c, off: undefined, energy: 1 };
    if (off === "train") {
      addNews(s, `${c.name} finished cooking class and is now a ${c.skill + 1}-star cook.`, "good");
      return { ...c, off: undefined, skill: c.skill + 1, energy: clamp(c.energy + 0.3, 0, 1) };
    }
    if (c.off) return c; // booked off during service: rests tomorrow
    return { ...c, energy: clamp(c.energy - (0.1 + 0.12 * clamp(busy, 0, 1)), 0, 1) };
  });
}
