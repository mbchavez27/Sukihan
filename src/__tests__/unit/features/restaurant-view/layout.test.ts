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

  it("dresses each stage like the eateries people know", () => {
    const kinds = (stage: 0 | 1 | 2 | 3) => layoutFor(stage).props.map((p) => p.kind);
    expect(kinds(0)).toEqual(expect.arrayContaining(["price-cards", "turo-turo"]));
    expect(kinds(1)).toEqual(expect.arrayContaining(["ulam-board", "turo-turo"]));
    expect(kinds(2)).toContain("menu-board");
    expect(kinds(3)).toContain("heritage-plaque");
    expect(kinds(3)).not.toContain("ulam-board");
  });

  it("puts the rice station inside the room, beside the tables", () => {
    ([1, 2, 3] as const).forEach((stage) => {
      const l = layoutFor(stage);
      const nearestTable = Math.min(...l.tableSlots.map((t) => Math.hypot(t.x - l.riceStation.x, t.z - l.riceStation.z)));
      expect(Math.abs(l.riceStation.x)).toBeLessThan(l.width / 2);
      expect(nearestTable).toBeGreaterThan(1.2);
    });
  });
});
