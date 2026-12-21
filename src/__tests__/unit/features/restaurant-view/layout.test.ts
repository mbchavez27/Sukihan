import { describe, expect, it } from "vitest";
import { createGame, fixturesOf, floorFor, floorSpots, roomOf, type StageLevel } from "@/features/restaurant";
import { layoutFor, seatsFor } from "@/features/restaurant-view/domain/layout";

const STAGE_LEVELS: ReadonlyArray<StageLevel> = [0, 1, 2, 3];

describe("layoutFor", () => {
  it("takes its size from the room the domain plans on", () => {
    STAGE_LEVELS.forEach((stage) => {
      const l = layoutFor(stage), room = roomOf(stage);
      expect([l.width, l.depth, l.walls, l.tableKind]).toEqual([room.width, room.depth, room.walls, room.tableKind]);
    });
  });

  it("starts as an open-air stall and gets walls once you move", () => {
    expect(layoutFor(0).walls).toBe(false);
    expect(layoutFor(1).walls).toBe(true);
  });

  it("mixes four-tops with two-tops (every third table)", () => {
    const spots = Array.from({ length: 5 }, (_, i) => ({ x: i * 2, z: 0 }));
    expect(seatsFor("plastic", spots)).toHaveLength(4 + 2 + 4 + 4 + 2);
  });
  it("keeps booths at four seats", () => expect(seatsFor("booth", [{ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 4, z: 0 }])).toHaveLength(12));

  it("dresses each stage like the eateries people know", () => {
    const kinds = (stage: StageLevel) => layoutFor(stage).props.map((p) => p.kind);
    expect(kinds(0)).toEqual(expect.arrayContaining(["price-cards", "turo-turo"]));
    expect(kinds(1)).toEqual(expect.arrayContaining(["ulam-board", "turo-turo"]));
    expect(kinds(2)).toContain("menu-board");
    expect(kinds(3)).toContain("heritage-plaque");
    expect(kinds(3)).not.toContain("ulam-board");
  });

  it("keeps every free-standing prop inside a fixture the floor plan works around", () => {
    // Wall signs and props outside the room don't take floor space.
    const onFloor = new Set(["turo-turo", "kaldero", "fan", "water"]);
    STAGE_LEVELS.forEach((stage) => {
      const l = layoutFor(stage), fixtures = fixturesOf(stage);
      const inside = (p: { x: number; z: number }) => fixtures.some((f) => p.x >= f.x1 && p.x <= f.x2 && p.z >= f.z1 && p.z <= f.z2);
      for (const p of [...l.props.filter((p) => onFloor.has(p.kind)), ...l.kitchenProps.filter((p) => p.kind !== "shelf")]) {
        expect(inside(p), `stage ${stage} ${p.kind}`).toBe(true);
      }
    });
  });

  it("puts default tables inside the dining room, clear of the kitchen", () => {
    STAGE_LEVELS.forEach((stage) => {
      const s = Object.assign(createGame("Test"), { stage, tables: [3, 8, 14, 20][stage] });
      const l = layoutFor(stage), room = roomOf(stage);
      for (const t of floorSpots(floorFor(s)).tables) {
        expect(Math.abs(t.x)).toBeLessThan(l.width / 2 - 0.4);
        expect(t.z).toBeGreaterThan(room.wallZ + 0.5);
        expect(t.z).toBeLessThan(l.depth / 2 - 0.4);
      }
    });
  });
});
