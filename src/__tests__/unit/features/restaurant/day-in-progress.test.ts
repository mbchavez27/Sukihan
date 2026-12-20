import { describe, expect, it } from "vitest";
import { seededRng } from "@/lib/rng";
import { closeDay, createGame, parseDayInProgress, planDay, serializeDay, type DayInProgress } from "@/features/restaurant";

const hosting = { seatedByYou: 2, seatedByStaff: 0, clearedByYou: 1, orderedByYou: 2, servedByYou: 1, billedByYou: 1, walkedOut: 0 };

function openDay(brand = "T"): { s: ReturnType<typeof createGame>; d: DayInProgress } {
  const s = createGame(brand);
  const plan = planDay(s, seededRng(4));
  const d: DayInProgress = { brand, plan, clock: 42.5, paid: 300, requests: [{ id: 1, kind: "tip", at: 0.3 }], handled: [1], missed: [], hosting };
  return { s, d };
}

/** What localStorage hands back: the day after a JSON round trip. */
const stored = (d: DayInProgress): unknown => JSON.parse(JSON.stringify(serializeDay(d)));

describe("parseDayInProgress", () => {
  it("brings back a saved open day exactly", () => {
    const { s, d } = openDay();
    expect(parseDayInProgress(stored(d), s)).toEqual(d);
  });

  it("ignores a day that already closed, so a reload after closing starts the next morning", () => {
    const { s, d } = openDay();
    closeDay(s, d.plan, d.paid);
    expect(parseDayInProgress(stored(d), s)).toBeUndefined();
  });

  it("ignores a day from another restaurant", () => {
    const { d } = openDay("Old Stall");
    expect(parseDayInProgress(stored(d), createGame("New Stall"))).toBeUndefined();
  });

  it("ignores nothing saved and junk", () => {
    const { s } = openDay();
    expect(parseDayInProgress(null, s)).toBeUndefined();
    expect(parseDayInProgress({ version: 1, clock: "noon" }, s)).toBeUndefined();
  });
});
