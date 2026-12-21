import { describe, expect, it } from "vitest";
import {
  buy, canPlace, closeDay, createGame, findItem, floorFor, footprint, movePiece, parseSave, placeNew, planDay, roomForTable, stageOf, tablesThatFit,
  type Cell, type FloorPlan, type GameState, type StageLevel,
} from "@/features/restaurant";
import { seededRng } from "@/lib/rng";

const STAGE_LEVELS: ReadonlyArray<StageLevel> = [0, 1, 2, 3];
const OLD_CAPS = [3, 8, 14, 20] as const;

const game = (over: Partial<GameState> = {}): GameState => Object.assign(createGame("Test"), over);

/** Every tile each piece covers, to check nothing overlaps. */
function tiles(plan: FloorPlan): string[] {
  const out: string[] = [];
  const add = (at: Cell, w: number, h: number) => { for (let r = at.r; r < at.r + h; r++) for (let c = at.c; c < at.c + w; c++) out.push(`${c},${r}`); };
  plan.tables.forEach((at, index) => { const f = footprint(plan.stage, { kind: "table", index }); add(at, f.w, f.h); });
  plan.stoves.forEach((at, index) => { const f = footprint(plan.stage, { kind: "stove", index }); add(at, f.w, f.h); });
  return out;
}

describe("floor plan", () => {
  it("fits more tables than the old fixed caps, about six at the stall", () => {
    expect(tablesThatFit(0)).toBeGreaterThanOrEqual(6);
    STAGE_LEVELS.forEach((stage) => expect(tablesThatFit(stage)).toBeGreaterThanOrEqual(OLD_CAPS[stage]));
  });

  it("lays out old saves without a floor plan with nothing overlapping", () => {
    STAGE_LEVELS.forEach((stage) => {
      const plan = floorFor(game({ stage, tables: OLD_CAPS[stage], stoves: stageOf(stage).maxStoves }));
      expect(plan.tables).toHaveLength(OLD_CAPS[stage]);
      expect(plan.stoves).toHaveLength(stageOf(stage).maxStoves);
      const all = tiles(plan);
      expect(new Set(all).size).toBe(all.length);
    });
  });

  it("refuses to put a table on top of another", () => {
    const plan = floorFor(game({ tables: 2 }));
    const check = canPlace(plan, { kind: "table", index: 1 }, plan.tables[0] as Cell);
    expect(check).toEqual({ ok: false, reason: "Something's already there" });
  });

  it("refuses to block the door", () => {
    const plan = floorFor(game({ tables: 2 }));
    // Walk the table along the front row: somewhere it hits the spot kept clear for the door.
    const reasons = Array.from({ length: 14 }, (_, c) => canPlace(plan, { kind: "table", index: 0 }, { c, r: 10 })).flatMap((r) => (r.ok ? [] : [r.reason]));
    expect(reasons).toContain("Keep the door and the pass clear");
  });

  it("refuses a move that walls a table off from the walkway", () => {
    // Pack the stall full, then try every spot for one table: none of the refusals may leave it unreachable.
    let s = game({ tables: 2, cash: 1e9 });
    while (roomForTable(s)) buy(s, "table");
    const plan = floorFor(s);
    expect(plan.tables.length).toBeGreaterThanOrEqual(6);
    for (let r = 0; r < 14; r++) for (let c = 0; c < 14; c++) {
      const moved = movePiece(plan, { kind: "table", index: 0 }, { c, r });
      if (moved.ok) expect(canPlace(moved.plan, { kind: "table", index: 0 }, moved.plan.tables[0] as Cell).ok).toBe(true);
    }
    s = game();
    expect(movePiece(floorFor(s), { kind: "stove", index: 0 }, { c: 4, r: 1 })).toEqual({ ok: false, reason: "Stoves go against the back wall of the kitchen" });
  });

  it("moves a table to a free spot and keeps the rest", () => {
    const plan = floorFor(game({ tables: 2 }));
    const to = { c: (plan.tables[0]?.c ?? 0), r: (plan.tables[0]?.r ?? 0) + 4 };
    const moved = movePiece(plan, { kind: "table", index: 0 }, to);
    expect(moved.ok).toBe(true);
    if (moved.ok) {
      expect(moved.plan.tables[0]).toEqual(to);
      expect(moved.plan.tables[1]).toEqual(plan.tables[1]);
    }
  });

  it("says no room in the shop exactly when no table fits", () => {
    const s = game({ cash: 1e9 });
    while (findItem(s, "table")?.status === "available") {
      expect(placeNew(floorFor(s), { kind: "table", index: s.tables })).toBeDefined();
      expect(buy(s, "table").ok).toBe(true);
    }
    if (s.tables < stageOf(0).maxTables) expect(placeNew(floorFor(s), { kind: "table", index: s.tables })).toBeUndefined();
    expect(findItem(s, "table")?.lockedReason).toMatch(/No room/);
    expect(s.tables).toBeGreaterThanOrEqual(6);
  });

  it("keeps a bought piece where it was placed, and starts fresh after a move", () => {
    const s = game({ cash: 1e9 });
    buy(s, "table");
    expect(s.floor?.tables).toHaveLength(3);
    const moved = movePiece(floorFor(s), { kind: "table", index: 2 }, { c: 0, r: 8 });
    if (!moved.ok) throw new Error(moved.reason);
    s.floor = moved.plan;
    buy(s, "decor:plants");
    expect(s.floor.tables[2]).toEqual({ c: 0, r: 8 });
    expect(s.floor.items.plants).toBeDefined();
    buy(s, "space");
    expect(s.floor.stage).toBe(1);
    expect(s.floor.tables).toHaveLength(3);
  });

  it("saves and loads the floor plan, and old saves without one still load", () => {
    const s = game({ cash: 1e9 });
    buy(s, "table");
    const loaded = parseSave(JSON.parse(JSON.stringify(s)));
    expect(loaded?.floor).toEqual(s.floor);
    const { floor: _floor, ...old } = s;
    expect(parseSave(JSON.parse(JSON.stringify(old)))?.floor).toBeUndefined();
  });

  it("doesn't turn extra tables into a money printer", () => {
    // Over two weeks the stall is held back by the kitchen and service, not seats, so more tables earn about the same.
    const served = (tables: number) => {
      const s = game({ tables, stoves: 2, servers: 2 });
      const rng = seededRng(11);
      let total = 0;
      for (let d = 0; d < 14; d++) total += closeDay(s, planDay(s, rng)).served;
      return total;
    };
    expect(served(8)).toBeLessThanOrEqual(served(3) * 1.1);
  });
});
