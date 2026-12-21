import { describe, expect, it } from "vitest";
import { createGame } from "@/features/restaurant";
import { cashTip, fameTip, starWord, starsTip, statusLine } from "@/features/hud/domain/status";
import { adviceFor } from "@/features/hud/domain/advice";

describe("status card", () => {
  it("puts a word on the stars", () => {
    expect(starWord(4.6)).toBe("Loved");
    expect(starWord(4)).toBe("Good");
    expect(starWord(3)).toBe("Okay");
    expect(starWord(2.2)).toBe("Meh");
    expect(starWord(1)).toBe("Unhappy");
    expect(starsTip(createGame("T"))).toMatch(/stars: customers think it's okay/);
  });

  it("explains fame and cash with real numbers", () => {
    const s = createGame("T");
    expect(fameTip(s)).toMatch(/^\d+ fame: about \d+ people want to eat here tomorrow/);
    expect(cashTip(s, 270)).toMatch(/Today: \+₱270 so far\. Every day costs about ₱[\d,]+ in wages and rent/);
  });

  it("says open with tables and line during service, and turns red when the line is long", () => {
    const s = createGame("T");
    const calm = statusLine(s, { free: 2, total: 4, toClear: 0, inLine: 1 }, "morning");
    expect(calm.text).toBe("Open · 2 of 4 tables free · 1 in line");
    expect(calm.alert).toBe(false);
    const busy = statusLine(s, { free: 0, total: 4, toClear: 1, inLine: 3 }, "morning");
    expect(busy.text).toBe("Open · 0 of 4 tables free · 3 in line · 1 to clear");
    expect(busy.alert).toBe(true);
    expect(busy.tip).toMatch(/Every table is taken/);
  });

  it("says closed outside service, with any danger", () => {
    const s = createGame("T");
    expect(statusLine(s, undefined, "morning").text).toBe("Closed · opens 10 AM");
    expect(statusLine(s, undefined, "night").text).toBe("Closed for the night");
    s.cleanliness = 0.2;
    const dirty = statusLine(s, undefined, "night");
    expect(dirty.text).toBe("Closed for the night · Dirty!");
    expect(dirty.alert).toBe(true);
    s.debtDays = 2;
    expect(statusLine(s, undefined, "night").text).toMatch(/In debt · 3 days/);
  });
});

describe("chika advice", () => {
  it("always has something to say, with the next goal and a place to act", () => {
    const tips = adviceFor(createGame("T"));
    expect(tips.length).toBeGreaterThan(0);
    expect(tips.length).toBeLessThanOrEqual(3);
    expect(tips.some((t) => t.title.startsWith("Next goal:"))).toBe(true);
  });
});
