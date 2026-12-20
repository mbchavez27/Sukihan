import { describe, expect, it } from "vitest";
import { dateOf, dayDemandFactor, dayNote, partySizes, rushAt, rushTime } from "@/features/restaurant";
import { seededRng } from "@/lib/rng";

describe("calendar", () => {
  it("starts on Monday, 4 January and counts real dates", () => {
    expect(dateOf(1).label).toBe("Mon, Jan 4");
    expect(dateOf(6)).toMatchObject({ label: "Sat, Jan 9", kind: "weekend" });
    expect(dateOf(29).label).toBe("Mon, Feb 1");
  });

  it("knows paydays (15th and end of month) and holidays", () => {
    expect(dateOf(12).payday).toBe(true); // Jan 15
    expect(dateOf(28).payday).toBe(true); // Jan 31
    expect(dateOf(13).payday).toBe(false);
    expect(dateOf(1 + 159).holiday).toBe("Independence Day"); // Jun 12
  });

  it("brings more people on weekends, paydays and holidays", () => {
    expect(dayDemandFactor(1)).toBe(1); // plain Monday
    expect(dayDemandFactor(6)).toBeGreaterThan(1); // Saturday
    expect(dayDemandFactor(12)).toBeGreaterThan(1); // payday Friday
    expect(dayNote(6)).toMatch(/Weekend/);
    expect(dayNote(12)).toMatch(/Payday/);
  });

  it("has a lunch-heavy weekday and a dinner-heavy weekend", () => {
    const count = (kind: "weekday" | "weekend", rush: "lunch" | "dinner") => {
      const rng = seededRng(4);
      return Array.from({ length: 4000 }, () => rushAt(rushTime(rng, kind))).filter((r) => r === rush).length;
    };
    expect(count("weekday", "lunch")).toBeGreaterThan(count("weekday", "dinner"));
    expect(count("weekend", "dinner")).toBeGreaterThan(count("weekend", "lunch"));
  });

  it("sends bigger groups on weekends", () => {
    const avg = (k: "weekday" | "weekend") => { const p = partySizes(k); return p.reduce((s, [w, n]) => s + w * n, 0) / p.reduce((s, [w]) => s + w, 0); };
    expect(avg("weekend")).toBeGreaterThan(avg("weekday") + 0.5);
  });
});

it("gives days before the start their real dates (for the month grid)", () => {
  expect(dateOf(-2)).toMatchObject({ date: 1, month: 0, weekday: 5 }); // Fri, Jan 1
});
