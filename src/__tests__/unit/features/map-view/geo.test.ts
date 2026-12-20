import { describe, expect, it } from "vitest";
import { CITIES, ISLAND_OUTLINES, getCity } from "@/features/game-data";
import { isLand, roadNetwork, sameLandmass } from "@/features/map-view/domain/geo";

describe("Philippine geography", () => {
  it("uses the real coastline with dozens of islands", () => expect(ISLAND_OUTLINES.length).toBeGreaterThan(50));

  it("puts the middle of Luzon and Mindanao on land, and the Sibuyan Sea in water", () => {
    expect(isLand(121.0, 15.5)).toBe(true);
    expect(isLand(125.0, 7.8)).toBe(true);
    expect(isLand(122.4, 12.6)).toBe(false);
  });

  it("knows Manila and Baguio share an island, and Manila and Cebu don't", () => {
    expect(sameLandmass(getCity("mnl"), getCity("bag"))).toBe(true);
    expect(sameLandmass(getCity("mnl"), getCity("ceb"))).toBe(false);
  });

  it("never builds a road across the sea", () => {
    for (const [a, b] of roadNetwork()) expect(sameLandmass(getCity(a), getCity(b))).toBe(true);
  });

  it("places most cities on land (a few sit right on the coast)", () => {
    expect(CITIES.filter((c) => isLand(c.lon, c.lat)).length).toBeGreaterThanOrEqual(15);
  });
});
