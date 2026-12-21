import { describe, expect, it } from "vitest";
import { HostStand } from "@/features/restaurant-view/domain/host-stand";

describe("HostStand", () => {
  it("only seats a party at a free table with enough seats", () => {
    const h = new HostStand([4, 2]);
    expect(h.fits(1, 3)).toBe(false);
    expect(h.seat(1, 3, 1, "you")).toBe(false);
    expect(h.seat(1, 3, 0, "you")).toBe(true);
    expect(h.fits(0, 1)).toBe(false);
  });

  it("puts a pair at the two-top, not the four-top", () => {
    expect(new HostStand([4, 2, 4]).bestTable(2)).toBe(1);
    expect(new HostStand([4, 2, 4]).bestTable(3)).toBe(0);
  });

  it("leaves a dirty table that can't be used until it's cleared", () => {
    const h = new HostStand([4]);
    h.seat(1, 2, 0, "staff");
    h.leave(0, 10);
    expect(h.bestTable(1)).toBe(-1);
    expect(h.clear(0, "you")).toBe(true);
    expect(h.bestTable(1)).toBe(0);
  });

  it("lets staff clear tables that have been dirty long enough", () => {
    const h = new HostStand([4, 4]);
    h.seat(1, 2, 0, "staff"); h.leave(0, 0);
    h.seat(2, 2, 1, "staff"); h.leave(1, 5);
    expect(h.dueForStaff(8, 6)).toEqual([0]);
  });

  it("counts who did the work, and starts fresh each morning", () => {
    const h = new HostStand([4, 4]);
    h.seat(1, 2, 0, "you"); h.seat(2, 2, 1, "staff");
    h.leave(0, 0); h.clear(0, "you");
    expect(h.stats).toMatchObject({ seatedByYou: 1, seatedByStaff: 1, clearedByYou: 1 });
    h.reset();
    expect(h.stats.seatedByYou).toBe(0);
    expect(h.tables.every((t) => t.kind === "free")).toBe(true);
  });

  it("keeps what's going on when a table is added", () => {
    const h = new HostStand([4]);
    h.seat(1, 2, 0, "you");
    h.resize([4, 2]);
    expect(h.tables.map((t) => t.kind)).toEqual(["taken", "free"]);
  });

  it("hands each seated party the next order stub, from 1 every morning", () => {
    const h = new HostStand([4, 4, 4]);
    h.seat(10, 2, 0, "you");
    h.seat(11, 2, 1, "staff");
    expect([h.stubOf(10), h.stubOf(11), h.stubOf(99)]).toEqual([1, 2, undefined]);
    expect(h.seat(12, 9, 2, "you")).toBe(false);
    expect(h.stubOf(12)).toBeUndefined();
    h.reset();
    h.seat(20, 2, 0, "you");
    expect(h.stubOf(20)).toBe(1);
  });

  it("goes on from the last stub when a day is picked up after a reload", () => {
    const h = new HostStand([4]);
    h.reset({ seatedByYou: 5, seatedByStaff: 2, clearedByYou: 0, orderedByYou: 0, servedByYou: 0, billedByYou: 0, walkedOut: 0 });
    h.seat(1, 2, 0, "you");
    expect(h.stubOf(1)).toBe(8);
  });
});
