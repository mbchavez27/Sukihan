import { describe, expect, it } from "vitest";
import { seededRng } from "@/lib/rng";
import { buy, callBack, capacity, closeDay, createGame, topProblem, parseSave, planDay, restChef, rollForecast, tasteScore, trainChef } from "@/features/restaurant";

const withChefs = () => {
  const s = createGame("T");
  s.cash = 100_000;
  buy(s, "stove");
  return s;
};

describe("chefs", () => {
  it("come with each new stove, with a name", () => {
    const s = withChefs();
    expect(s.chefs).toHaveLength(1);
    expect(s.chefs[0]?.name).toMatch(/^Chef /);
  });

  it("get tired from working and cook slower when exhausted", () => {
    const s = withChefs();
    const fresh = capacity(s).kitchen;
    for (let i = 0; i < 8; i++) closeDay(s, planDay(s, seededRng(i)));
    expect(s.chefs[0]?.energy ?? 1).toBeLessThan(0.3);
    expect(capacity(s).kitchen).toBeLessThan(fresh);
    expect(topProblem(s, s.history.at(-1))?.id).toBe("tired-chefs");
  });

  it("come back fully rested after a day off, and that day the kitchen is short", () => {
    const s = withChefs();
    s.chefs = s.chefs.map((c) => ({ ...c, energy: 0.1 }));
    restChef(s, 0);
    expect(capacity(s).kitchen).toBeLessThan(capacity({ ...s, chefs: [] }).kitchen);
    closeDay(s, planDay(s, seededRng(1)));
    expect(s.chefs[0]).toMatchObject({ energy: 1, off: undefined });
  });

  it("get better at cooking class, which costs money and a day", () => {
    const s = withChefs();
    const cash = s.cash, taste = tasteScore(s);
    expect(trainChef(s, 0).ok).toBe(true);
    expect(s.cash).toBeLessThan(cash);
    closeDay(s, planDay(s, seededRng(2)));
    expect(s.chefs[0]?.skill).toBe(2);
    expect(tasteScore(s)).toBeGreaterThan(taste);
  });

  it("refunds class if you call the chef back", () => {
    const s = withChefs();
    const cash = s.cash;
    trainChef(s, 0);
    callBack(s, 0);
    expect(s.cash).toBe(cash);
  });

  it("are created for older saves that had stoves but no chefs", () => {
    const old = { ...createGame("T"), stoves: 3 } as Record<string, unknown>;
    delete old.chefs;
    expect(parseSave(old)?.chefs).toHaveLength(2);
  });
});

describe("palengke", () => {
  it("is cheaper and tastier than the supplier", () => {
    const s = createGame("T");
    s.marketStock = 200;
    const supplier = planDay(s, seededRng(3), { plates: 30, market: "supplier" });
    const palengke = planDay(s, seededRng(3), { plates: 30, market: "palengke" });
    expect(palengke.ingredients).toBeLessThan(supplier.ingredients);
    expect(palengke.mood.taste).toBeGreaterThan(supplier.mood.taste);
  });

  it("only has so much each morning", () => {
    const s = createGame("T");
    s.marketStock = 12;
    expect(planDay(s, seededRng(4), { plates: 40, market: "palengke" }).prepared).toBe(12);
  });

  it("sets tomorrow's stock in the evening", () => {
    const s = createGame("T");
    rollForecast(s, seededRng(5));
    expect(s.marketStock).toBeGreaterThan(0);
  });
});

describe("a day off booked during service", () => {
  it("starts tomorrow, not today", () => {
    const s = withChefs();
    s.chefs = s.chefs.map((c) => ({ ...c, energy: 0.5 }));
    const today = planDay(s, seededRng(9));
    restChef(s, 0);
    closeDay(s, today);
    expect(s.chefs[0]?.off).toBe("rest");
    expect(s.chefs[0]?.energy).toBe(0.5);
    closeDay(s, planDay(s, seededRng(10)));
    expect(s.chefs[0]).toMatchObject({ off: undefined, energy: 1 });
  });
});

describe("price level", () => {
  it("trades bill size against how many people come, and is remembered", () => {
    const s = createGame("T");
    s.fame = 60;
    const cheap = planDay(s, seededRng(12), { plates: 999, price: "mura" });
    const pricey = planDay(s, seededRng(12), { plates: 999, price: "mahal" });
    expect(cheap.demand).toBeGreaterThan(pricey.demand);
    expect(pricey.avgBill).toBeGreaterThan(cheap.avgBill);
    closeDay(s, pricey);
    expect(s.priceLevel).toBe("mahal");
  });
});
