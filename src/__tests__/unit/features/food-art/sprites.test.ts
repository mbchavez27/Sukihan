import { describe, expect, it } from "vitest";
import { DISHES } from "@/features/game-data";
import { DRAWN, FOOD_ROW_WIDTHS, PALETTE, SIZE, roundFood, spriteRows } from "@/features/food-art";

describe("food sprites", () => {
  it("draws every dish on the menu", () => {
    expect([...DRAWN].sort()).toEqual(DISHES.map((d) => d.id).sort());
  });

  it.each(DISHES.map((d) => d.id))("%s is 16×16 and only uses palette colours", (id) => {
    const rows = spriteRows(id);
    expect(rows).toHaveLength(SIZE);
    for (const row of rows) {
      expect(row).toHaveLength(SIZE);
      for (const ch of row) expect(ch === "." || ch in PALETTE).toBe(true);
    }
    const food = roundFood(id);
    if (food) food.forEach((row, i) => expect(row).toHaveLength(FOOD_ROW_WIDTHS[i] ?? 0));
  });
});
