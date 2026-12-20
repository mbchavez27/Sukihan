import { describe, expect, it } from "vitest";
import { menuStats, priceFit, valueVerdict } from "@/features/simulation";

describe("menuStats", () => {
  it("rewards variety: five dishes appeal more than one", () => {
    expect(menuStats(["adobo", "silog", "pancit", "sinigang", "lumpia"]).appeal).toBeGreaterThan(menuStats(["adobo"]).appeal);
  });
  it("slows the kitchen only past four dishes", () => {
    expect(menuStats(["adobo", "silog", "pancit", "sinigang"]).kitchenLoad).toBe(1);
    expect(menuStats(["adobo", "silog", "pancit", "sinigang", "lumpia"]).kitchenLoad).toBeLessThan(1);
  });
});

describe("priceFit", () => {
  it("is exactly 1 at the ideal price", () => expect(priceFit(150, 150)).toBe(1));
  it("treats cheaper food as a bargain", () => expect(priceFit(100, 150)).toBeGreaterThan(1));
  it("never drops to zero, however expensive", () => expect(priceFit(10_000, 150)).toBeGreaterThan(0));
});

describe("valueVerdict", () => {
  it("labels the boundary just under 1.05 as fair", () => expect(valueVerdict(104, 100)).toBe("fair"));
  it("labels double the ideal as too expensive", () => expect(valueVerdict(200, 100)).toBe("too expensive"));
});
