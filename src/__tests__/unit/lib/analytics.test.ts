import { describe, expect, it } from "vitest";
import { shouldCountVisit } from "@/lib/analytics";
import { LIVE_HOST } from "@/config/constants";

describe("shouldCountVisit", () => {
  it.each([
    ["a visit to the live site", "token", LIVE_HOST, "", true],
    ["no token yet", "", LIVE_HOST, "", false],
    ["a local copy", "token", "localhost", "", false],
    ["a link carrying a restaurant", "token", LIVE_HOST, "#move=abc", false],
  ])("%s", (_, token, hostname, hash, counted) => expect(shouldCountVisit(token, { hostname, hash })).toBe(counted));
});
