import { describe, expect, it } from "vitest";
import { UNLI_TASTE, averageBill, buy, createGame, dailyWages, decorPoints, floorHelp, parseSave, shopItems, tasteScore } from "@/features/restaurant";

describe("small upgrades", () => {
  it("are sold in the shop tabs they belong to, some locked until a bigger place", () => {
    const s = createGame("T");
    expect(shopItems(s, "tables").map((i) => i.key)).toEqual(expect.arrayContaining(["up:bench", "up:qr", "up:tv"]));
    expect(shopItems(s, "tables").find((i) => i.key === "up:tv")?.status).toBe("locked");
    expect(shopItems(s, "staff")[0]?.key).toBe("up:host");
  });

  it("do what they say", () => {
    const s = createGame("T");
    s.cash = 50_000;
    const bill = averageBill(s), wages = dailyWages(s);
    buy(s, "up:qr"); buy(s, "up:host"); buy(s, "up:bench");
    expect(averageBill(s)).toBeGreaterThan(bill);
    expect(dailyWages(s)).toBe(wages + 450);
    expect(floorHelp(s).patience).toBeCloseTo(1.3);
    s.stage = 1; buy(s, "up:karaoke");
    expect(decorPoints(s)).toBe(3);
  });
});

describe("unli rice station", () => {
  it("opens at the carinderia, makes food taste better and charges for the rice every day", () => {
    const s = createGame("T");
    s.cash = 50_000;
    expect(buy(s, "up:unli").ok).toBe(false);
    s.stage = 1;
    const taste = tasteScore(s), wages = dailyWages(s);
    expect(buy(s, "up:unli").ok).toBe(true);
    expect(tasteScore(s)).toBeCloseTo(Math.min(1, taste + UNLI_TASTE));
    expect(dailyWages(s)).toBe(wages + 200);
    expect(floorHelp(s).unli).toBe(true);
  });

  it("still charges the receptionist and guard what they always cost", () => {
    const s = createGame("T");
    const base = dailyWages(s);
    s.upgrades = ["host", "guard", "bench"];
    expect(dailyWages(s)).toBe(base + 450 + 550);
  });
});

describe("floor help", () => {
  it("nobody helps on the floor until you hire for it", () => {
    const h = floorHelp(createGame("T"));
    expect([h.seat, h.order, h.serve, h.clear]).toEqual([0, 0, 0, 0]);
  });

  it("servers take orders and serve; cleaners clear; the receptionist seats", () => {
    const s = createGame("T");
    Object.assign(s, { servers: 1, cleaners: 1, upgrades: ["host", "bell"] });
    const h = floorHelp(s);
    expect(h.seat).toBe(1);
    expect(h.order).toBe(1);
    expect(h.serve).toBeGreaterThan(h.order);
    expect(h.clear).toBeGreaterThan(1);
  });
});

it("turns an old Fast (3×) save into the new 2×", () => {
  expect(parseSave({ ...createGame("T"), speed: 3 })?.speed).toBe(2);
});
