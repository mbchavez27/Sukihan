import { describe, expect, it } from "vitest";
import { seededRng } from "@/lib/rng";
import { capacity, closeDay, createGame, planDay, tightestLimit } from "@/features/restaurant";

describe("planDay", () => {
  it("never serves more people than the tightest part of the restaurant allows", () => {
    const s = createGame("T");
    s.fame = 500;
    const day = planDay(s, seededRng(1));
    const c = capacity(s);
    expect(day.served).toBe(Math.min(c.seats, c.kitchen, c.service));
    expect(day.lost).toBe(day.demand - day.served);
  });

  it("starts with the owner alone as the bottleneck, which points players at hiring a server", () => {
    expect(tightestLimit(capacity(createGame("T")))).toBe("service");
  });

  it("does not change the state; closeDay books it", () => {
    const s = createGame("T");
    const before = JSON.stringify(s);
    const day = planDay(s, seededRng(2));
    expect(JSON.stringify(s)).toBe(before);
    closeDay(s, day);
    expect(s.day).toBe(1);
    expect(s.cash).toBe(15_000 + day.profit);
  });

  it("does not double-count revenue already paid out during the day", () => {
    const s = createGame("T");
    const day = planDay(s, seededRng(3));
    s.cash += 500;
    closeDay(s, day, 500);
    expect(s.cash).toBe(15_000 + day.profit);
  });

  it("gets dirty without cleaners", () => {
    const s = createGame("T");
    const rng = seededRng(4);
    for (let i = 0; i < 6; i++) closeDay(s, planDay(s, rng));
    expect(s.cleanliness).toBeLessThan(0.6);
  });
});
