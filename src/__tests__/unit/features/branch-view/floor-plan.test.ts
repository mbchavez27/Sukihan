import { describe, expect, it } from "vitest";
import { MAX_VISIBLE_TABLES, floorPlan, tableCountFor } from "@/features/branch-view/domain/floor-plan";

describe("floorPlan", () => {
  it("seats four diners per table and caps very large branches", () => {
    expect(tableCountFor(16)).toBe(4);
    expect(tableCountFor(500)).toBe(MAX_VISIBLE_TABLES);
  });
  it("keeps every table inside the walls", () => {
    const plan = floorPlan("diner", 88, 3);
    for (const t of plan.tables) {
      expect(Math.abs(t.x)).toBeLessThan(plan.width / 2);
      expect(Math.abs(t.z)).toBeLessThan(plan.depth / 2);
    }
  });
  it("adds a stove per kitchen level, up to six", () => {
    expect(floorPlan("eatery", 16, 1).stations).toHaveLength(2);
    expect(floorPlan("eatery", 16, 5).stations).toHaveLength(6);
  });
  it("keeps kiosk tables clear of the doorway", () => {
    const plan = floorPlan("kiosk", 0, 1);
    for (const t of plan.tables) expect(t.x).toBeLessThan(plan.entrance.x - 0.8);
  });
  it("gives cloud kitchens a rider dock and no dining tables", () => {
    const plan = floorPlan("cloud", 0, 1);
    expect(plan.tables).toHaveLength(0);
    expect(plan.dock).toBeDefined();
  });
  it("gives the carinderia a turo-turo display counter by the door", () => {
    expect(floorPlan("eatery", 16, 1).counter).toBeDefined();
  });
});
