import { describe, expect, it } from "vitest";
import { seededRng } from "@/lib/rng";
import { createGame, newBranch, parseSave, simulateDay } from "@/features/simulation";

describe("parseSave", () => {
  it("round-trips a played game through JSON", () => {
    const s = createGame("Kain Tayo", "dvo");
    s.branches.push(newBranch(s, "dvo", "eatery", false));
    const rng = seededRng(9);
    for (let i = 0; i < 5; i++) simulateDay(s, rng);
    expect(parseSave(JSON.parse(JSON.stringify(s)))?.day).toBe(5);
  });
  it("round-trips a cloud kitchen, which has no servers", () => {
    const s = createGame("Kain Tayo", "mnl");
    s.research.done.push("cloud");
    s.branches.push(newBranch(s, "mnl", "cloud", false));
    simulateDay(s, seededRng(3));
    expect(parseSave(JSON.parse(JSON.stringify(s)))?.branches[0]?.format).toBe("cloud");
  });
  it("rejects a save with an unknown city", () => {
    const s = { ...createGame("X", "mnl"), home: "atlantis" };
    expect(parseSave(s)).toBeUndefined();
  });
  it("rejects junk", () => expect(parseSave("not a save")).toBeUndefined());
});
