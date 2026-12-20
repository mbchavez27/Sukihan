import { describe, expect, it } from "vitest";
import { LINES, pick, say } from "@/features/dialogue";
import { seededRng } from "@/lib/rng";

describe("dialogue", () => {
  it("fills in the dish name", () => {
    expect(say("order", { dish: "Adobo" }, seededRng(1))).toContain("Adobo");
  });

  it("never says the same line twice in a row", () => {
    const rng = seededRng(2);
    let prev = "";
    for (let i = 0; i < 50; i++) {
      const line = say("served", {}, rng);
      expect(line).not.toBe(prev);
      prev = line;
    }
  });

  it("has a few lines for every moment", () => {
    for (const pool of Object.values(LINES)) expect(pool.length).toBeGreaterThanOrEqual(4);
  });

  it("works with a one-line pool", () => expect(pick("solo", ["Hi"], seededRng(3))).toBe("Hi"));
});
