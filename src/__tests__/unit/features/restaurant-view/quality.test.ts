import { describe, expect, it } from "vitest";
import { AutoQuality, startingLevel } from "@/features/restaurant-view/domain/quality";
import { parseGraphics } from "@/lib/graphics-settings";

/** Runs a few seconds of steady frames and returns the levels it stepped down to. */
function run(auto: AutoQuality, fps: number, seconds: number): string[] {
  const steps: string[] = [];
  for (let i = 0; i < fps * seconds; i++) { const l = auto.sample(1000 / fps); if (l) steps.push(l); }
  return steps;
}

describe("startingLevel", () => {
  it.each([
    [{ touch: false, cores: 10, memory: 8 }, "high"],
    [{ touch: false, cores: 4 }, "medium"],
    [{ touch: true, cores: 8, memory: 8 }, "medium"],
    [{ touch: true, cores: 8, memory: 2 }, "low"],
    [{ touch: false, cores: 2 }, "low"],
    [{ touch: true }, "medium"],
    [{ touch: false, cores: 10, gpu: "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)" }, "low"],
    [{ touch: false, cores: 10, gpu: "ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)" }, "high"],
  ] as const)("%o starts on %s", (device, level) => expect(startingLevel(device)).toBe(level));
});

describe("AutoQuality", () => {
  it("steps down once per slow stretch, and stops at Low", () => {
    const auto = new AutoQuality("high");
    expect(run(auto, 25, 8)).toEqual(["medium"]);
    expect(run(auto, 25, 30)).toEqual(["low"]);
    expect(auto.level).toBe("low");
  });

  it("leaves a smooth game alone and never steps back up", () => {
    const auto = new AutoQuality("medium");
    expect(run(auto, 60, 60)).toEqual([]);
    expect(auto.level).toBe("medium");
  });

  it("forgives a slow start", () => {
    const auto = new AutoQuality("high");
    expect(run(auto, 10, 2)).toEqual([]);
    expect(run(auto, 60, 20)).toEqual([]);
  });

  it("ignores the gap left by a hidden tab", () => {
    const auto = new AutoQuality("high");
    for (let i = 0; i < 10; i++) { expect(run(auto, 60, 5)).toEqual([]); expect(auto.sample(60_000)).toBeUndefined(); }
    expect(auto.level).toBe("high");
  });
});

describe("AutoQuality on a machine that can barely draw", () => {
  it("steps down when frames keep taking over a second", () => {
    const auto = new AutoQuality("high");
    expect([1, 2, 3, 4, 5, 6].map(() => auto.sample(1500))).toEqual([undefined, undefined, "medium", undefined, undefined, "low"]);
  });
});

describe("parseGraphics", () => {
  it("reads what was saved", () => {
    expect(parseGraphics({ choice: "low" })).toEqual({ choice: "low" });
    expect(parseGraphics({ choice: "auto", autoLevel: "medium" })).toEqual({ choice: "auto", autoLevel: "medium" });
  });

  it.each([undefined, null, "high", { choice: "ultra" }, {}])("falls back to Auto for %o", (raw) => expect(parseGraphics(raw)).toEqual({ choice: "auto" }));

  it("drops a broken Auto level but keeps the choice", () => {
    expect(parseGraphics({ choice: "auto", autoLevel: 7 }).choice).toBe("auto");
    expect(parseGraphics({ choice: "auto", autoLevel: 7 }).autoLevel).toBeUndefined();
  });
});
