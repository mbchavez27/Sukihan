import { CITIES, ISLAND_OUTLINES, type City, type CityId, type LonLat } from "@/features/game-data";

/** World units per degree. The map is centred between Luzon and Mindanao. */
export const UNITS_PER_DEGREE = 10;
const CENTER_LON = 121.8;
const CENTER_LAT = 12.2;
export const LAND_HEIGHT = 0.5;

export const toWorld = (lon: number, lat: number): { x: number; z: number } => ({ x: (lon - CENTER_LON) * UNITS_PER_DEGREE, z: -(lat - CENTER_LAT) * UNITS_PER_DEGREE });

interface Box { readonly minX: number; readonly maxX: number; readonly minY: number; readonly maxY: number }
const boxes: ReadonlyArray<Box> = ISLAND_OUTLINES.map((ring) => ({
  minX: Math.min(...ring.map((p) => p[0])), maxX: Math.max(...ring.map((p) => p[0])),
  minY: Math.min(...ring.map((p) => p[1])), maxY: Math.max(...ring.map((p) => p[1])),
}));

function insideRing(lon: number, lat: number, ring: ReadonlyArray<LonLat>): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if (!a || !b) continue;
    if (a[1] > lat !== b[1] > lat && lon < ((b[0] - a[0]) * (lat - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit;
  }
  return hit;
}

/** Index of the island a point is on, or -1 for sea. */
export function islandAt(lon: number, lat: number): number {
  return ISLAND_OUTLINES.findIndex((ring, i) => {
    const b = boxes[i];
    return !!b && lon >= b.minX && lon <= b.maxX && lat >= b.minY && lat <= b.maxY && insideRing(lon, lat, ring);
  });
}

export const isLand = (lon: number, lat: number): boolean => islandAt(lon, lat) >= 0;

/** True when a straight road between two points stays on one island. */
export function sameLandmass(a: City, b: City): boolean {
  const island = islandAt(a.lon, a.lat);
  if (island < 0) return false;
  for (let t = 0.1; t < 1; t += 0.1) if (islandAt(a.lon + (b.lon - a.lon) * t, a.lat + (b.lat - a.lat) * t) !== island) return false;
  return islandAt(b.lon, b.lat) === island;
}

/** Highways: each city links to its two nearest neighbours that it can reach by land. */
export function roadNetwork(): ReadonlyArray<readonly [CityId, CityId]> {
  const seen = new Set<string>();
  const roads: Array<readonly [CityId, CityId]> = [];
  for (const a of CITIES) {
    const near = CITIES.filter((b) => b.id !== a.id && sameLandmass(a, b))
      .sort((p, q) => Math.hypot(p.lon - a.lon, p.lat - a.lat) - Math.hypot(q.lon - a.lon, q.lat - a.lat))
      .slice(0, 2);
    for (const b of near) {
      const key = [a.id, b.id].sort().join("-");
      if (!seen.has(key)) { seen.add(key); roads.push([a.id, b.id]); }
    }
  }
  return roads;
}
