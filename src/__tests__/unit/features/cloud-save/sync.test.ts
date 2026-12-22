import { describe, expect, it } from "vitest";
import { decideSync, hasFinishedDaySince, isUploadDue } from "@/features/cloud-save/domain/sync.domain";

const at = (day: number, spoons = 0, branches = 0) => ({ day, spoons, branches });

describe("isUploadDue", () => {
  it.each([
    ["nothing uploaded yet", undefined, at(1), true],
    ["the day after an upload", at(4), at(5), false],
    ["two days after an upload", at(4), at(6), true],
    ["a new spoon", at(4), at(5, 1), true],
    ["a new branch", at(4), at(5, 0, 1), true],
    ["a new game", at(40), at(1), true],
  ])("%s", (_, last, now, due) => expect(isUploadDue(last, now)).toBe(due));
});

describe("hasFinishedDaySince", () => {
  it("is false right after an upload and true one finished day later", () => {
    expect(hasFinishedDaySince(at(4), at(4))).toBe(false);
    expect(hasFinishedDaySince(at(4), at(5))).toBe(true);
  });
});

describe("decideSync", () => {
  it.each([
    ["no saves anywhere", false, undefined, [], "nothing"],
    ["only this device has one", true, undefined, [], "upload"],
    ["only the cloud has one", false, "v1", [], "download"],
    ["the cloud has the one this device sent", true, "v1", ["v1"], "keep-playing"],
    ["another device saved since", true, "v2", ["v1"], "ask"],
  ] as const)("%s", (_, hasLocal, cloudVersion, knownVersions, decision) => {
    expect(decideSync({ hasLocal, cloudVersion, knownVersions })).toBe(decision);
  });
});
