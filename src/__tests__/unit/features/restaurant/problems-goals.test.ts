import { describe, expect, it } from "vitest";
import { seededRng } from "@/lib/rng";
import { GOALS, claimGoals, closeDay, createGame, currentGoal, parseSave, planDay, tablesThatFit, topProblem } from "@/features/restaurant";
import { playBot } from "./playthrough";

describe("topProblem", () => {
  it("says nothing before the first day", () => expect(topProblem(createGame("T"), undefined)).toBeUndefined());

  it("points at a server when people leave because the owner can't keep up", () => {
    const s = createGame("T");
    s.fame = 60;
    const p = topProblem(s, planDay(s, seededRng(1)));
    expect(p?.id).toBe("line");
    expect(p?.fix.kind === "shop" ? p.fix.item : undefined).toBe("server");
  });

  it("points at moving somewhere bigger when the stall is full", () => {
    const s = createGame("T");
    Object.assign(s, { fame: 400, tables: tablesThatFit(0), stoves: 2, servers: 4 });
    const p = topProblem(s, planDay(s, seededRng(3)));
    expect(p?.fix.kind === "shop" ? p.fix.item : undefined).toBe("space");
    expect(p?.tip).toContain("Carinderia");
  });

  it("flags a dirty restaurant and points at a cleaner", () => {
    const s = createGame("T");
    s.cleanliness = 0.2;
    s.servers = 1;
    const p = topProblem(s, planDay(s, seededRng(2)));
    expect(p?.fix.kind === "shop" ? p.fix.item : undefined).toBe("cleaner");
  });
});

describe("goals", () => {
  it("are done one at a time, in order", () => {
    const s = createGame("T");
    s.servers = 1; // goal 2 is met, but goal 1 is not yet
    expect(claimGoals(s)).toHaveLength(0);
    s.totals.customers = 60;
    expect(claimGoals(s).map((g) => g.id)).toEqual(["first-customers", "hire-server"]);
    expect(currentGoal(s)?.id).toBe("add-table");
  });

  it("pays each reward once", () => {
    const s = createGame("T");
    s.totals.customers = 60;
    claimGoals(s);
    const cash = s.cash;
    claimGoals(s);
    expect(s.cash).toBe(cash);
  });
});

describe("balance", () => {
  it("lets a sensible player finish Act 1 in 18 to 60 days without going broke", () => {
    for (const seed of [1, 7, 42]) {
      const { actOneDay, lowestCash } = playBot(120, seed);
      expect(actOneDay, `seed ${seed}`).toBeDefined();
      expect(actOneDay ?? 0).toBeGreaterThanOrEqual(18);
      expect(actOneDay ?? 999).toBeLessThanOrEqual(60);
      expect(lowestCash).toBeGreaterThan(-5000);
    }
  });
  it("has 11 Act 1 goals", () => expect(GOALS).toHaveLength(11));
});

describe("parseSave", () => {
  it("round-trips a played game", () => {
    const s = createGame("Kain Tayo");
    const rng = seededRng(5);
    for (let i = 0; i < 4; i++) closeDay(s, planDay(s, rng));
    expect(parseSave(JSON.parse(JSON.stringify(s)))?.day).toBe(4);
  });
  it("rejects older v2 saves so they start fresh", () => expect(parseSave({ version: 2, brand: "x" })).toBeUndefined());
});
