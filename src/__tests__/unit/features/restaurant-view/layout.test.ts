import { describe, expect, it } from "vitest";
import { STAGES } from "@/features/restaurant";
import { layoutFor, seatsFor } from "@/features/restaurant-view/domain/layout";

describe("layoutFor", () => {
  it("has a table slot and stove slot for every table and stove the stage allows", () => {
    ([0, 1, 2, 3] as const).forEach((stage) => {
      const l = layoutFor(stage);
      expect(l.tableSlots).toHaveLength(STAGES[stage].maxTables);
      expect(l.stoveSlots).toHaveLength(STAGES[stage].maxStoves);
    });
  });

  it("keeps every table inside the floor, clear of the kitchen", () => {
    ([0, 1, 2, 3] as const).forEach((stage) => {
      const l = layoutFor(stage);
      for (const t of l.tableSlots) {
        expect(Math.abs(t.x)).toBeLessThan(l.width / 2 - 0.4);
        expect(t.z).toBeGreaterThan(-l.depth / 2 + 2);
        expect(t.z).toBeLessThan(l.depth / 2 - 0.4);
      }
    });
  });

  it("starts as an open-air stall and gets walls once you move", () => {
    expect(layoutFor(0).walls).toBe(false);
    expect(layoutFor(1).walls).toBe(true);
  });

  it("mixes four-tops with two-tops (every third table)", () => expect(seatsFor(layoutFor(1), 5)).toHaveLength(4 + 2 + 4 + 4 + 2));
  it("keeps booths at four seats", () => expect(seatsFor(layoutFor(3), 3)).toHaveLength(12));
});
