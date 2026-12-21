import { describe, expect, it } from "vitest";
import { createGame, dishProfit, expectedTomorrow, moodStars, type Prep } from "@/features/restaurant";
import { dishBadges, moodBreakdown, paybackPlates, reachableDishes, whyMarket, whyPlates, whyPrice, whySpecial } from "@/features/hud/domain/explain";

const prep = (over: Partial<Prep> = {}): Prep => ({ plates: 40, special: "adobo", market: "supplier", price: "sakto", ...over });

describe("explaining the morning card", () => {
  it("counts the extra guests a special brings, with the game's own numbers", () => {
    const s = createGame("T");
    const extra = Math.round(expectedTomorrow(s, "adobo", "sakto") - expectedTomorrow(s, undefined, "sakto"));
    expect(whySpecial(s, prep())).toContain(`+${extra} guest`);
    expect(whySpecial(s, prep({ special: undefined }))).toMatch(/Pick a dish/);
  });

  it("warns when regulars are tired of the special", () => {
    const s = Object.assign(createGame("T"), { lastSpecial: "adobo", specialStreak: 2 });
    expect(whySpecial(s, prep())).toMatch(/Switch it up/);
  });

  it("shows all three price levels and the serving limit", () => {
    const lines = whyPrice(createGame("T"), prep());
    expect(lines).toHaveLength(4);
    expect(lines[0]).toMatch(/^Mura: about \d+ guests at ₱[\d,]+ each/);
    expect(lines[3]).toMatch(/up to \d+/);
  });

  it("puts palengke and supplier side by side in pesos", () => {
    const s = Object.assign(createGame("T"), { marketStock: 30 });
    const text = whyMarket(s, prep({ plates: 40 }));
    // Starter menu costs (42 + 40 + 30) / 3 per plate.
    const cost = (42 + 40 + 30) / 3;
    expect(text).toContain(`₱${Math.round(40 * cost * 0.8).toLocaleString("en-PH")}`);
    expect(text).toContain(`₱${Math.round(40 * cost).toLocaleString("en-PH")}`);
    expect(text).toMatch(/only has 30 plates/);
  });

  it("explains the plate guess and what selling out costs", () => {
    expect(whyPlates(createGame("T"), prep())).toMatch(/My guess \(\d+\)/);
  });
});

describe("explaining the stars", () => {
  it("weights the five parts exactly like the rating does and finds the costliest one", () => {
    const mood = { taste: 0.8, service: 0.9, cleanliness: 0.2, ambience: 0.5, waiting: 1 };
    const b = moodBreakdown(mood);
    expect(b.parts.reduce((sum, p) => sum + p.weight * p.value * 5, 0)).toBeCloseTo(moodStars(mood));
    expect(b.weakest.id).toBe("cleanliness");
    expect(b.weakest.shop).toEqual({ tab: "staff", item: "cleaner" });
  });
});

describe("best dishes", () => {
  it("marks the best earner and the favourite", () => {
    const s = createGame("T");
    const b = dishBadges(s, ["adobo", "silog", "pancit"]);
    expect(b.bestProfit).toBe("adobo"); // 120 - 42
    expect(dishProfit(s, "adobo")).toBe(78);
    expect(dishBadges(s, ["adobo"])).toEqual({});
  });

  it("knows how many plates pay off a new recipe", () => {
    const s = createGame("T");
    expect(paybackPlates(s, "sinigang")).toBe(Math.ceil(2500 / (150 - 55)));
    expect(reachableDishes(s)).toContain("sinigang");
    expect(reachableDishes(s)).not.toContain("steak");
  });
});
