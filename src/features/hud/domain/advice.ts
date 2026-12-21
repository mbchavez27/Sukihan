import { currentGoal, topProblem, type GameState, type ProblemFix } from "@/features/restaurant";
import { peso } from "@/lib/format";
import { coachTarget } from "./coach";
import { moodBreakdown } from "./explain";

/**
 * Chika that helps: a few short tips worded like a neighbour's advice, each with the place to fix it.
 * Built fresh from the restaurant, most urgent first, at most three.
 */
export interface Advice {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  readonly fix?: ProblemFix;
  /** Good news reads friendlier. */
  readonly good?: boolean;
}

/** Below this, a mood part is worth a tip. */
const WEAK = 0.8;

/** Used when nothing needs fixing, picked by the day so it changes. */
export const EVERGREEN: ReadonlyArray<Omit<Advice, "id">> = [
  { title: "More tables, more people", text: "If the line gets long, add a table and use Ayos to squeeze it in. Keep a walkway clear.", fix: { kind: "shop", tab: "tables", item: "table" } },
  { title: "Specials pull a crowd", text: "Pick a special each morning. On weekends and paydays it brings even more people." },
  { title: "Palengke saves money", text: "Palengke ingredients are fresher and cheaper, but only for a few plates. Use the supplier on busy days." },
  { title: "Tap the stars", text: "Your stars come from five things. Tap them to see which one customers want fixed first." },
  { title: "Keep it clean", text: "A dirty floor drags down every star. A cleaner pays for themselves fast.", fix: { kind: "shop", tab: "staff", item: "cleaner" } },
];

export function adviceFor(s: GameState): Advice[] {
  const out: Advice[] = [];
  const last = s.history.at(-1);
  const problem = topProblem(s, last);
  if (problem) out.push({ id: `problem:${problem.id}`, title: problem.title, text: problem.tip, fix: problem.fix, good: problem.good });

  if (last) {
    const weakest = moodBreakdown(last.mood).weakest;
    const fix: ProblemFix = { kind: "shop", tab: weakest.shop.tab, item: weakest.shop.item };
    const same = problem?.fix.kind === "shop" && problem.fix.tab === fix.tab;
    if (weakest.value < WEAK && !same) out.push({ id: `mood:${weakest.id}`, title: `Customers say: ${weakest.label.toLowerCase()} could be better`, text: weakest.fix, fix });
  }

  const goal = currentGoal(s);
  if (goal) {
    const [cur, target] = goal.progress(s);
    const target2 = coachTarget(s);
    out.push({
      id: `goal:${goal.id}`,
      title: `Next goal: ${goal.title}`,
      text: `${Math.min(cur, target)} of ${target} done. Finish it for +${peso(goal.reward)}.`,
      fix: target2 ? { kind: "shop", tab: target2.tab, item: target2.item } : undefined,
    });
  }

  if (out.length < 2) {
    const tip = EVERGREEN[s.day % EVERGREEN.length];
    if (tip) out.push({ id: `tip:${s.day % EVERGREEN.length}`, ...tip, good: true });
  }
  return out.slice(0, 3);
}
