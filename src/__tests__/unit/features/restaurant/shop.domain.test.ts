import { describe, expect, it } from "vitest";
import { buy, createGame, findItem, letGo, shopItems, tablesThatFit } from "@/features/restaurant";

describe("shop", () => {
  it("charges the price and applies the item", () => {
    const s = createGame("T");
    const price = findItem(s, "table")?.price ?? 0;
    expect(buy(s, "table").ok).toBe(true);
    expect(s.tables).toBe(3);
    expect(s.cash).toBe(15_000 - price);
  });

  it("refuses when money is short and says how much more is needed", () => {
    const s = createGame("T");
    s.cash = 100;
    const r = buy(s, "server");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain("more");
    expect(s.servers).toBe(0);
  });

  it("caps tables by what fits on the floor and points to moving", () => {
    const s = createGame("T");
    s.tables = tablesThatFit(0);
    const table = findItem(s, "table");
    expect(table?.status).toBe("maxed");
    expect(table?.lockedReason).toContain("Carinderia");
  });

  it("locks dishes and decor until the place is big enough", () => {
    const s = createGame("T");
    expect(findItem(s, "dish:lechon")?.status).toBe("locked");
    s.stage = 1;
    expect(findItem(s, "dish:lechon")?.status).toBe("available");
  });

  it("adds a dish's fame once, when it joins the menu", () => {
    const s = createGame("T");
    const fame = s.fame;
    buy(s, "dish:sinigang");
    expect(s.fame).toBe(fame + 8);
    expect(buy(s, "dish:sinigang").ok).toBe(false);
  });

  it("never offers the Golden Spoon steak in Act 1", () => {
    expect(shopItems(createGame("T"), "menu").some((i) => i.key === "dish:steak")).toBe(false);
  });

  it("lets go of staff but not below zero", () => {
    const s = createGame("T");
    expect(letGo(s, "server").ok).toBe(false);
    s.servers = 1;
    expect(letGo(s, "server").ok).toBe(true);
    expect(s.servers).toBe(0);
  });
});
