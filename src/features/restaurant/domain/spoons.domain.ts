import type { DayResult, GameState, Mood } from "../state/game-state";
import { addNews } from "../state/game-state";
import type { StageLevel } from "./stages";

/** The made-up "Gintong Kutsara" guide's Golden Spoons. Not affiliated with any real guide. */
export const SPOON_GUIDE = "Gintong Kutsara";
export const MAX_SPOONS = 3;
/** Days to wait after an inspector leaves unimpressed. */
export const INSPECTOR_COOLDOWN = 3;
/** After a spoon is won, the guide waits this long before judging the next one. */
export const NEXT_SPOON_WAIT = 7;
/** Branches doing badly gets back to the inspectors. */
export const BRAND_HAPPINESS_FOR_SPOONS = 3.5;

interface SpoonNeeds {
  readonly taste: number;
  readonly service: number;
  readonly ambience: number;
  readonly stars: number;
  readonly stage: StageLevel;
  readonly signatureDish: boolean;
  readonly headChef: boolean;
}

export const SPOON_NEEDS: ReadonlyArray<SpoonNeeds> = [
  { taste: 0.75, service: 0.75, ambience: 0.75, stars: 4.2, stage: 2, signatureDish: false, headChef: false },
  { taste: 0.88, service: 0.88, ambience: 0.9, stars: 4.5, stage: 3, signatureDish: false, headChef: true },
  { taste: 0.97, service: 0.95, ambience: 1, stars: 4.7, stage: 3, signatureDish: true, headChef: true },
];

export type BarKey = "taste" | "service" | "ambience";
export interface SpoonBar { readonly key: BarKey; readonly label: string; readonly value: number; readonly target: number }
export interface SpoonCheck {
  /** The spoon being worked toward (1..3), or undefined when all three are won. */
  readonly spoon?: number;
  readonly bars: ReadonlyArray<SpoonBar>;
  readonly stars: { readonly value: number; readonly target: number };
  /** Plain-words list of what's still missing, most useful first. */
  readonly missing: ReadonlyArray<string>;
  readonly ready: boolean;
}

const BAR_LABELS: Readonly<Record<BarKey, string>> = { taste: "Taste", service: "Service", ambience: "Ambience" };
const BAR_TIPS: Readonly<Record<BarKey, string>> = {
  taste: "Taste: better gear, a head chef, premium ingredients or new dishes",
  service: "Service: more servers or a sommelier",
  ambience: "Ambience: more decor",
};

/** How close the flagship is to the next spoon, judged on a day's mood (yesterday's by default). */
export function spoonCheck(s: GameState, mood: Mood | undefined = s.history.at(-1)?.mood, stars = s.rating): SpoonCheck {
  const spoon = s.spoons < MAX_SPOONS ? s.spoons + 1 : undefined;
  const need = spoon ? SPOON_NEEDS[spoon - 1] : undefined;
  if (!need || !spoon) return { bars: [], stars: { value: stars, target: 5 }, missing: [], ready: false };
  const m = mood ?? { taste: 0, service: 0, ambience: 0, cleanliness: 0, waiting: 0 };
  const bars: SpoonBar[] = (["taste", "service", "ambience"] as const).map((key) => ({ key, label: BAR_LABELS[key], value: m[key], target: need[key] }));
  const missing: string[] = [];
  if (s.stage < need.stage) missing.push(need.stage === 2 ? "Move into a Restaurant" : "Move into a Big restaurant");
  if (need.headChef && !s.headChef) missing.push("Hire a head chef");
  if (need.signatureDish && !s.dishes.includes("steak")) missing.push("Add the Ribeye Steak to your menu");
  for (const b of bars) if (b.value < b.target) missing.push(`${BAR_TIPS[b.key]} (${Math.round(b.value * 100)}% of ${Math.round(b.target * 100)}%)`);
  if (stars < need.stars) missing.push(`Reach ${need.stars.toFixed(1)} stars`);
  if (s.franchises.length && s.brandHappiness < BRAND_HAPPINESS_FOR_SPOONS) missing.push(`Get franchise happiness to ${BRAND_HAPPINESS_FOR_SPOONS} stars`);
  return { spoon, bars, stars: { value: stars, target: need.stars }, missing, ready: missing.length === 0 };
}

export type BookResult = { readonly ok: true; readonly message: string } | { readonly ok: false; readonly reason: string };

/** Invites the inspector to eat on the next business day, once everything looks ready. */
export function bookInspector(s: GameState): BookResult {
  const check = spoonCheck(s);
  if (!check.spoon) return { ok: false, reason: "You already have every Golden Spoon." };
  if (s.inspector.status === "booked") return { ok: false, reason: "The inspector is already coming tomorrow." };
  if (s.day < s.inspector.cooldownUntil) return { ok: false, reason: `The inspector can visit again on day ${s.inspector.cooldownUntil + 1}.` };
  if (!check.ready) return { ok: false, reason: `Not ready yet: ${check.missing[0] ?? ""}` };
  s.inspector = { status: "booked", cooldownUntil: s.inspector.cooldownUntil };
  return { ok: true, message: "Booked! A secret inspector will eat here tomorrow." };
}

/** Judges the inspector's meal using that day's mood and the stars the day ends on. */
export function judgeInspection(s: GameState, mood: Mood, starsAfter: number): DayResult["inspection"] {
  if (s.inspector.status !== "booked") return undefined;
  const check = spoonCheck(s, mood, starsAfter);
  if (!check.spoon) return undefined;
  return check.ready ? { spoon: check.spoon, passed: true } : { spoon: check.spoon, passed: false, reason: check.missing[0] };
}

/** Books the inspector's verdict into the state. */
export function applyInspection(s: GameState, day: DayResult): void {
  const i = day.inspection;
  if (!i) return;
  if (i.passed) {
    s.spoons = Math.max(s.spoons, i.spoon);
    s.fame += 60 * i.spoon;
    s.inspector = { status: "idle", cooldownUntil: day.day + NEXT_SPOON_WAIT };
    addNews(s, `The ${SPOON_GUIDE} guide gave you Golden Spoon #${i.spoon}!`, "good");
  } else {
    s.inspector = { status: "idle", cooldownUntil: day.day + INSPECTOR_COOLDOWN };
    addNews(s, `The inspector left unimpressed. ${i.reason ?? ""}`, "bad");
  }
}
