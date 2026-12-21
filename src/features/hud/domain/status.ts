import { dailyWages, dateOf, dayNote, daysLeft, expectedTomorrow, stageOf, type GameState } from "@/features/restaurant";
import { peso, pesoExact, signedPeso } from "@/lib/format";

/**
 * What the status card says: a word for the stars, a live line about the floor, and the longer
 * hover texts that explain each number with the game's own figures.
 */

/** Live numbers from the floor during service. */
export interface FloorStatus {
  readonly free: number;
  readonly total: number;
  readonly toClear: number;
  readonly inLine: number;
}

/** A line this long or longer shows the status in red. */
export const LONG_LINE = 3;

export function starWord(rating: number): string {
  if (rating >= 4.5) return "Loved";
  if (rating >= 3.8) return "Good";
  if (rating >= 3) return "Okay";
  if (rating >= 2) return "Meh";
  return "Unhappy";
}

export function starsTip(s: GameState): string {
  return `${s.rating.toFixed(1)} stars: customers think it's ${starWord(s.rating).toLowerCase()}. Tap to see why.`;
}

export function fameTip(s: GameState): string {
  return `${Math.round(s.fame)} fame: about ${Math.round(expectedTomorrow(s))} people want to eat here tomorrow. Happy guests spread the word.`;
}

export function cashTip(s: GameState, today: number): string {
  const costs = dailyWages(s) + stageOf(s.stage).rent;
  return `${pesoExact(s.cash)} in the bank. Today: ${signedPeso(today)} so far. Every day costs about ${peso(costs)} in wages and rent.`;
}

export function placeTip(s: GameState): string {
  const note = dayNote(s.day + 1);
  return `${stageOf(s.stage).name}, day ${s.day + 1} (${dateOf(s.day + 1).long}).${note ? ` ${note}` : ""} Tap for the calendar.`;
}

export interface StatusLine {
  readonly text: string;
  /** Short and loud: something needs you now. */
  readonly alert: boolean;
  readonly tip: string;
}

/** One line under the date: open or closed, tables and line, plus any danger. */
export function statusLine(s: GameState, floor: FloorStatus | undefined, closedFor: "morning" | "night"): StatusLine {
  const danger = daysLeft(s);
  const warn = danger?.reason === "bankrupt" ? `In debt · ${danger.days} day${danger.days === 1 ? "" : "s"}`
    : danger ? `Low stars · ${danger.days} day${danger.days === 1 ? "" : "s"}`
    : s.cleanliness < 0.45 ? "Dirty!" : undefined;
  const warnTip = danger?.reason === "bankrupt" ? "Get back above ₱0 or the bank closes you."
    : danger ? "Get back above 2 stars or nobody comes anymore." : s.cleanliness < 0.45 ? "Customers hate sticky tables. A cleaner fixes this." : "";
  if (!floor) {
    const text = closedFor === "morning" ? "Closed · opens 10 AM" : "Closed for the night";
    return { text: warn ? `${text} · ${warn}` : text, alert: !!warn, tip: `${closedFor === "morning" ? "Doors open at 10 AM." : "See you tomorrow."} ${warnTip}`.trim() };
  }
  const parts = ["Open", `${floor.free} of ${floor.total} tables free`, `${floor.inLine} in line`];
  if (floor.toClear) parts.push(`${floor.toClear} to clear`);
  if (warn) parts.push(warn);
  const busy = floor.inLine >= LONG_LINE;
  const tip = [
    `${floor.free} table${floor.free === 1 ? "" : "s"} free, ${floor.inLine} group${floor.inLine === 1 ? "" : "s"} waiting.`,
    floor.inLine && floor.free ? "Seat them before their hearts run out." : floor.inLine ? "Every table is taken: clear tables fast, or add more with Ayos." : "",
    floor.toClear ? `${floor.toClear} table${floor.toClear === 1 ? " needs" : "s need"} clearing before anyone can sit.` : "",
    warnTip,
  ].filter(Boolean).join(" ");
  return { text: parts.join(" · "), alert: busy || !!warn, tip };
}
