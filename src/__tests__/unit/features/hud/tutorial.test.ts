import { describe, expect, it } from "vitest";
import { createGame, parseSave } from "@/features/restaurant";
import { TUTORIAL_STEPS, calmFloor, nextStep } from "@/features/hud/domain/tutorial";

const indexOf = (waitFor: string) => TUTORIAL_STEPS.findIndex((s) => s.waitFor === waitFor);

describe("first-day tutorial", () => {
  it("starts for new games and stays off for old saves", () => {
    const s = createGame("T");
    expect(s.tutorial).toBe(0);
    expect(parseSave(JSON.parse(JSON.stringify(s)))?.tutorial).toBe(0);
    const { tutorial: _t, ...old } = s;
    expect(parseSave(JSON.parse(JSON.stringify(old)))?.tutorial).toBeUndefined();
  });

  it("moves on when the player does what the step asks, not otherwise", () => {
    const seat = indexOf("seat");
    expect(nextStep(seat, "special")).toBe(seat);
    expect(nextStep(seat, "seat")).toBe(seat + 1);
    // Floor steps have no Next button: you learn by doing.
    expect(nextStep(seat, "next")).toBe(seat);
  });

  it("walks the whole table loop in order", () => {
    let step: number | undefined = indexOf("select");
    for (const e of ["select", "seat", "order", "serve", "paid", "clear"] as const) step = nextStep(step, e);
    expect(TUTORIAL_STEPS[step ?? -1]?.place).toBe("summary");
  });

  it("skips ahead when the player opens the doors early", () => {
    expect(nextStep(0, "open")).toBe(indexOf("select"));
  });

  it("ends after the last step", () => {
    expect(nextStep(TUTORIAL_STEPS.length - 1, "next")).toBeUndefined();
    expect(nextStep(undefined, "next")).toBeUndefined();
  });

  it("keeps guests patient only while a table lesson is running", () => {
    expect(calmFloor(indexOf("select"))).toBe(true);
    expect(calmFloor(indexOf("clear"))).toBe(true);
    expect(calmFloor(0)).toBe(false);
    expect(calmFloor(TUTORIAL_STEPS.length - 1)).toBe(false);
    expect(calmFloor(undefined)).toBe(false);
  });
});
