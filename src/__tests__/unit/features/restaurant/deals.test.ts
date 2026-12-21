import { describe, expect, it } from "vitest";
import { DEAL_DISCOUNT } from "@/config/constants";
import { DEALS_PER_DAY, createGame, dailyDeals, findItem, hasAffordableDeal, takeDeal } from "@/features/restaurant";

describe("Suki deals", () => {
  it("offer the same three cards all day, and new ones the next day", () => {
    const s = createGame("Deals");
    s.day = 4;
    const keys = dailyDeals(s).map((d) => d.item.key);
    expect(keys).toHaveLength(DEALS_PER_DAY);
    expect(dailyDeals(s).map((d) => d.item.key)).toEqual(keys);
    const days = [5, 6, 7, 8].map((day) => { s.day = day; return dailyDeals(s).map((d) => d.item.key).join(); });
    expect(new Set([keys.join(), ...days]).size).toBeGreaterThan(1);
  });

  it("only offer upgrades, decorations and dishes the player can actually buy", () => {
    const s = createGame("Deals");
    for (let day = 1; day <= 20; day++) {
      s.day = day;
      for (const d of dailyDeals(s)) {
        expect(d.item.key).toMatch(/^(up|decor|dish):/);
        expect(d.item.status).toBe("available");
      }
    }
  });

  it("are cheaper than the shop", () => {
    const s = createGame("Deals");
    for (const d of dailyDeals(s)) {
      expect(d.price).toBeLessThan(d.item.price);
      expect(Math.abs(d.price - d.item.price * (1 - DEAL_DISCOUNT))).toBeLessThanOrEqual(5);
    }
  });

  it("take the discounted price and give the item", () => {
    const s = createGame("Deals");
    s.cash = 100_000;
    const deal = dailyDeals(s)[0];
    if (!deal) throw new Error("no deal");
    expect(takeDeal(s, deal.item.key).ok).toBe(true);
    expect(s.cash).toBe(100_000 - deal.price);
    expect(findItem(s, deal.item.key)?.status).not.toBe("available");
  });

  it("refuse when money is short, and change nothing", () => {
    const s = createGame("Deals");
    s.cash = 0;
    const deal = dailyDeals(s)[0];
    if (!deal) throw new Error("no deal");
    const before = JSON.stringify(s);
    expect(hasAffordableDeal(s)).toBe(false);
    expect(takeDeal(s, deal.item.key).ok).toBe(false);
    expect(JSON.stringify(s)).toBe(before);
  });

  it("refuse items that aren't on tonight's list", () => {
    const s = createGame("Deals");
    s.cash = 100_000;
    expect(takeDeal(s, "table").ok).toBe(false);
  });
});
