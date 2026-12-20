import { describe, expect, it } from "vitest";
import { seededRng } from "@/lib/rng";
import { STRIKES_TO_LOSE, closeDay, createGame, lossOf, openFranchise, planDay, topProblem, type GameState } from "@/features/restaurant";
import { playBot } from "./playthrough";

const playDays = (s: GameState, days: number, seed = 1) => {
  const rng = seededRng(seed);
  for (let i = 0; i < days && !lossOf(s); i++) closeDay(s, planDay(s, rng));
};

describe("losing", () => {
  it("goes bankrupt after five days in a row in debt", () => {
    const s = createGame("T");
    Object.assign(s, { cash: -50_000, servers: 6, cleaners: 4 });
    playDays(s, 10);
    expect(lossOf(s)?.reason).toBe("bankrupt");
    expect(s.debtDays).toBe(STRIKES_TO_LOSE);
  });

  it("forgives debt the moment you climb back above zero", () => {
    const s = createGame("T");
    s.cash = -100;
    playDays(s, 1);
    expect(s.cash).toBeGreaterThan(0);
    expect(s.debtDays).toBe(0);
  });

  it("closes for good after five days under the star floor", () => {
    const s = createGame("T");
    Object.assign(s, { rating: 1, cleanliness: 0, cash: 1_000_000 });
    playDays(s, 10);
    expect(lossOf(s)?.reason).toBe("no-customers");
  });

  it("warns before losing, with the days left", () => {
    const s = createGame("T");
    Object.assign(s, { cash: -5_000, debtDays: 2 });
    s.history = [planDay(s, seededRng(2))];
    expect(topProblem(s, s.history.at(-1))?.title).toBe("In debt! 3 days left");
  });

  it("loses the newest branch when franchise happiness falls under 2 stars", () => {
    const s = createGame("T");
    Object.assign(s, { stage: 2, goalsDone: ["restaurant"], cash: 5_000_000, rating: 4 });
    openFranchise(s, "qc");
    openFranchise(s, "ang");
    s.brandHappiness = 1;
    playDays(s, 1);
    expect(s.franchises.map((f) => f.city)).toEqual(["qc"]);
  });

  it("fines dirty restaurants, but never in the first week (typhoons come from the forecast)", () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed < 60; seed++) {
      const s = createGame("T");
      Object.assign(s, { day: 10, cleanliness: 0.1, cash: 1_000_000 });
      const d = planDay(s, seededRng(seed));
      if (d.mishap) kinds.add(d.mishap.kind);
      if (d.mishap?.kind === "health-fine") expect(d.profit).toBe(d.revenue + d.royalties - d.ingredients - d.wages - d.rent - d.mishap.fine);
    }
    expect([...kinds]).toEqual(["health-fine"]);
    const fresh = createGame("T");
    fresh.cleanliness = 0;
    for (let seed = 1; seed < 30; seed++) expect(planDay(fresh, seededRng(seed)).mishap).toBeUndefined();
  });

  it("lets a sensible player play the whole game without losing", () => {
    for (const seed of [1, 7, 42]) expect(lossOf(playBot(330, seed).state), `seed ${seed}`).toBeUndefined();
  });

  it("punishes hiring everyone on day one", () => {
    const s = createGame("T");
    Object.assign(s, { servers: 6, cleaners: 4, stoves: 2, cash: 2000 });
    playDays(s, 40);
    expect(lossOf(s)).toBeDefined();
  });
});
