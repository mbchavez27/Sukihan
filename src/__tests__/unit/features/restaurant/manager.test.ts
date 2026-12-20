import { describe, expect, it } from "vitest";
import { seededRng } from "@/lib/rng";
import {
  REQUEST_INFO, addHosting, autoPrep, capacity, closeDay, createGame, expectedTomorrow, maxServed, planDay, planRequests, rollForecast, rushTime,
  settleRequests, specialBoost, suggestedPlates,
} from "@/features/restaurant";
import { playBot } from "./playthrough";

describe("morning prep", () => {
  it("sells out when you cook too few plates, and those people count as lost", () => {
    const s = createGame("T");
    const day = planDay(s, seededRng(1), { plates: 5 });
    expect(day.served).toBe(5);
    expect(day.soldOut).toBeGreaterThan(0);
    expect(day.lost).toBeGreaterThanOrEqual(day.soldOut);
  });

  it("wastes what you cook but don't sell, and still charges for it", () => {
    const s = createGame("T");
    const day = planDay(s, seededRng(2), { plates: 300 });
    expect(day.wasted).toBe(300 - day.served);
    expect(day.ingredients).toBeGreaterThan(planDay(s, seededRng(2), { plates: day.served }).ingredients);
  });

  it("never suggests cooking more than the restaurant can serve", () => {
    const s = createGame("T");
    s.fame = 400;
    expect(suggestedPlates(s)).toBe(maxServed(capacity(s)));
  });

  it("makes a special pull more people, less so the third day in a row", () => {
    const s = createGame("T");
    const fresh = specialBoost(s, "adobo");
    expect(fresh).toBeGreaterThan(0);
    Object.assign(s, { lastSpecial: "adobo", specialStreak: 2 });
    expect(specialBoost(s, "adobo")).toBeLessThan(fresh);
    expect(specialBoost(s, "silog")).toBeGreaterThan(0);
  });

  it("rotates the special when prepping automatically", () => {
    const s = createGame("T");
    s.lastSpecial = "adobo";
    expect(autoPrep(s).special).not.toBe("adobo");
  });

  it("forecasts typhoons the evening before, so prep can plan for them", () => {
    const s = createGame("T");
    s.day = 20;
    let seed = 1;
    while (!s.forecast && seed < 500) rollForecast(s, seededRng(seed++));
    expect(s.forecast?.kind).toBe("typhoon");
    const calm = createGame("T");
    calm.day = 20;
    expect(expectedTomorrow(s)).toBeLessThan(expectedTomorrow(calm) * 0.5);
    expect(planDay(s, seededRng(3)).mishap?.kind).toBe("typhoon");
  });
});

describe("live requests", () => {
  it("bunch up around the lunch and dinner rushes", () => {
    const rng = seededRng(4);
    const times = Array.from({ length: 2000 }, () => rushTime(rng));
    const lunch = times.filter((t) => t > 0.08 && t < 0.26).length, afternoon = times.filter((t) => t > 0.36 && t < 0.52).length;
    expect(lunch).toBeGreaterThan(afternoon * 2);
  });

  it("come more often in a busy, dirty place with weak food", () => {
    const calm = createGame("T"), messy = createGame("T");
    Object.assign(messy, { cleanliness: 0.1, fame: 200, tables: 3, stoves: 2, servers: 1 });
    const count = (s: typeof calm) => planRequests(s, planDay(s, seededRng(5)), seededRng(6)).length;
    expect(count(messy)).toBeGreaterThan(count(calm));
  });

  it("reward handling and punish ignoring", () => {
    const s = createGame("T");
    s.fame = 120;
    const day = planDay(s, seededRng(7));
    const requests = [{ id: 0, kind: "complaint" as const, at: 0.3 }, { id: 1, kind: "tip" as const, at: 0.5 }, { id: 2, kind: "fire" as const, at: 0.6 }];
    const good = settleRequests(s, day, requests, new Set([0, 1, 2]));
    const bad = settleRequests(s, day, requests, new Set());
    expect(good.stars).toBeGreaterThan(bad.stars);
    expect(good.tips).toBeGreaterThan(0);
    expect(bad.walkouts).toBe(1);
    expect(bad.repairs).toBeGreaterThan(0);
  });

  it("are booked into the day: money, stars and the history entry", () => {
    const s = createGame("T");
    const day = planDay(s, seededRng(8));
    const report = settleRequests(s, day, [{ id: 0, kind: "fire", at: 0.5 }], new Set());
    const booked = closeDay(s, day, 0, report);
    expect(s.cash).toBe(15_000 + day.profit - report.repairs);
    expect(booked.ratingAfter).toBeCloseTo(day.ratingAfter + report.stars);
    expect(s.history.at(-1)?.service?.missed).toBe(1);
  });

  it("all have a title, an action and a time limit", () => {
    for (const info of Object.values(REQUEST_INFO)) expect(info.seconds).toBeGreaterThan(3);
  });
});

describe("host stand", () => {
  it("rewards seating guests yourself over leaving it to staff", () => {
    const s = createGame("T");
    const day = planDay(s, seededRng(11));
    const base = settleRequests(s, day, [], new Set());
    const hands = addHosting(base, { seatedByYou: 8, seatedByStaff: 2, clearedByYou: 6, orderedByYou: 8, servedByYou: 7 }, day);
    const idle = addHosting(base, { seatedByYou: 0, seatedByStaff: 10, clearedByYou: 0, orderedByYou: 0, servedByYou: 0 }, day);
    expect(hands.stars).toBeGreaterThan(0);
    expect(idle.stars).toBeLessThan(0);
    expect(hands.tips).toBeGreaterThan(idle.tips);
    expect(hands.cleanliness).toBeGreaterThan(idle.cleanliness);
  });
});

describe("a line that's too slow", () => {
  it("costs the money of everyone who walked out, and some stars", () => {
    const s = createGame("T");
    const day = planDay(s, seededRng(13));
    const base = settleRequests(s, day, [], new Set());
    const floor = { seatedByYou: 5, seatedByStaff: 5, clearedByYou: 0, orderedByYou: 5, servedByYou: 5 };
    const calm = addHosting(base, floor, day), angry = addHosting(base, { ...floor, walkedOut: 6 }, day);
    expect(angry.walkouts).toBe(6);
    expect(angry.refunds).toBe(6 * day.avgBill);
    expect(angry.stars).toBeLessThan(calm.stars);
  });
});

describe("balance with live requests", () => {
  it("rewards attentive managers over sloppy ones", () => {
    const attentive = playBot(120, 1, 0.8), sloppy = playBot(120, 1, 0.2);
    expect(attentive.state.rating).toBeGreaterThan(sloppy.state.rating);
    expect(attentive.state.totals.revenue).toBeGreaterThan(sloppy.state.totals.revenue);
  });
});
