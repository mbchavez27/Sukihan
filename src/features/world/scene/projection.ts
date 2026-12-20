import type { LonLat } from "@/features/game-data";

/** World units per degree. The map is centred on the Sibuyan Sea. */
export const UNITS_PER_DEGREE = 10;
const CENTER_LON = 121.8;
const CENTER_LAT = 12.2;
export const LAND_HEIGHT = 0.6;

/** Plane coordinates used by island shapes (y points north). */
export const toPlane = ([lon, lat]: LonLat): { x: number; y: number } => ({
  x: (lon - CENTER_LON) * UNITS_PER_DEGREE,
  y: (lat - CENTER_LAT) * UNITS_PER_DEGREE,
});

/** World coordinates on the ground (north is -z). */
export const toWorld = (lon: number, lat: number): { x: number; z: number } => {
  const p = toPlane([lon, lat]);
  return { x: p.x, z: -p.y };
};
