/**
 * The first-day tutorial ("Turo"): a coach bubble walks a new player through one morning and one
 * table from door to clean-up, then the stars and Ayos. Progress is a step index saved in the game;
 * undefined means done or skipped.
 */

/** Things the player does that a step can wait for. */
export type TutorEvent = "special" | "suggest" | "open" | "select" | "seat" | "order" | "serve" | "paid" | "clear";

/** Where a step shows: on the morning card, on the floor during service, or on the end-of-day card. */
export type TutorPlace = "morning" | "floor" | "summary";

export interface TutorStep {
  readonly place: TutorPlace;
  /** CSS selector for what the bubble points at. If it isn't on screen yet, the bubble waits at the top. */
  readonly target: string;
  readonly text: string;
  /** The step moves on when the player does this. */
  readonly waitFor?: TutorEvent;
  /** The step can also move on with a Next button. */
  readonly next?: boolean;
}

export const TUTORIAL_STEPS: ReadonlyArray<TutorStep> = [
  { place: "morning", target: ".menu-look .dish-chips", text: "Good morning! Pick today's special. It pulls in a few more people.", waitFor: "special", next: true },
  { place: "morning", target: '[data-why="market"]', text: "Palengke is cheaper and fresher but can run out. The supplier never does. Tap any ? to see today's numbers.", next: true },
  { place: "morning", target: '[data-prep="suggest"]', text: "Not sure how much to cook? Tap Use my guess.", waitFor: "suggest", next: true },
  { place: "morning", target: ".dialog-actions .btn.primary", text: "All set. Open the doors!", waitFor: "open" },
  { place: "floor", target: ".party-tag", text: "Guests! Tap the group waiting in line. Don't worry, they'll wait while you learn.", waitFor: "select" },
  { place: "floor", target: ".seat-marker", text: "Now tap Seat here on a table with enough seats.", waitFor: "seat" },
  { place: "floor", target: ".order-tag", text: "They're ready to order. Tap Order.", waitFor: "order" },
  { place: "floor", target: ".serve-tag", text: "The kitchen is cooking. When the plate is up, tap Serve.", waitFor: "serve" },
  { place: "floor", target: ".bill-tag", text: "They're eating. When the Bill tag pops up, tap it to get paid.", waitFor: "paid" },
  { place: "floor", target: ".clear-tag", text: "Last one: tap Clear so the next group can sit. That's the whole loop!", waitFor: "clear" },
  { place: "summary", target: ".why-stars summary", text: "Day done! Tap here to see why you got your stars and what to fix first.", next: true },
  { place: "floor", target: '.hub-btn[data-sheet="negosyo"]', text: "Need more tables? Open Negosyo and tap Ayos to arrange your place. That's everything. Have fun!", next: true },
];

/**
 * The step after an event. A step moves on when its own action happens, or on Next where offered.
 * Doing something a later step on the same screen asks for (opening the doors early) skips ahead.
 */
export function nextStep(step: number | undefined, e: TutorEvent | "next"): number | undefined {
  if (step === undefined) return undefined;
  const cur = TUTORIAL_STEPS[step];
  if (!cur) return undefined;
  let done = -1;
  if (e === "next") done = cur.next ? step : -1;
  else for (let i = step; i < TUTORIAL_STEPS.length && TUTORIAL_STEPS[i]?.place === cur.place; i++) if (TUTORIAL_STEPS[i]?.waitFor === e) { done = i; break; }
  if (done < 0) return step;
  return done + 1 < TUTORIAL_STEPS.length ? done + 1 : undefined;
}

/** While the floor steps run, guests don't lose patience, so nobody storms off mid-lesson. */
export const calmFloor = (step: number | undefined): boolean => {
  const cur = step === undefined ? undefined : TUTORIAL_STEPS[step];
  return !!cur && cur.place === "floor" && !!cur.waitFor;
};
