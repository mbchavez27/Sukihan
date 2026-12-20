import { describe, expect, it } from "vitest";
import { createGame, newBranch } from "@/features/simulation";
import { toWorldView } from "@/features/world/domain/world-view";

describe("toWorldView", () => {
  it("marks only cities with branches as hot in the default view", () => {
    const s = createGame("T", "ceb");
    s.branches.push(newBranch(s, "ceb", "eatery", false));
    const view = toWorldView(s, undefined, "default");
    expect(view.cities.find((c) => c.id === "ceb")?.heat).toBe(1);
    expect(view.cities.find((c) => c.id === "mnl")?.heat).toBe(0);
  });
  it("lists the storm's island group while a typhoon is active", () => {
    const s = createGame("T", "ceb");
    s.modifiers.push({ kind: "demand", group: "Visayas", factor: 0.35, untilDay: 3 });
    expect(toWorldView(s, undefined, "default").stormGroups).toEqual(["Visayas"]);
  });
});
