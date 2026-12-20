import { z } from "zod";
import philippines from "../generated/philippines.json";

/** A point as [longitude, latitude]. */
export type LonLat = readonly [number, number];

const ringsSchema = z.object({ rings: z.array(z.array(z.tuple([z.number(), z.number()])).min(4)).min(1) });

/**
 * Real coastlines of the Philippines (Natural Earth 1:10m, public domain), 86 islands,
 * simplified to about 900 m. Regenerate with `npm run geo`.
 */
export const ISLAND_OUTLINES: ReadonlyArray<ReadonlyArray<LonLat>> = ringsSchema.parse(philippines).rings;

export interface Landmark {
  readonly name: string;
  readonly kind: "range" | "volcano" | "lake";
  readonly lon: number;
  readonly lat: number;
  /** Peak height in map units (mountains), or radius in degrees (lakes). */
  readonly size: number;
  /** Lakes only: east–west stretch relative to north–south. */
  readonly stretch?: number;
}

/** Hand-placed at their real locations; ranges are a chain of peaks. */
export const LANDMARKS: ReadonlyArray<Landmark> = [
  ...[[120.85, 17.9, 1.6], [120.95, 17.45, 2.0], [120.98, 17.0, 2.1], [120.88, 16.6, 1.8], [120.78, 16.25, 1.4]].map(([lon, lat, size]) => ({ name: "Cordillera Central", kind: "range" as const, lon: lon ?? 0, lat: lat ?? 0, size: size ?? 1 })),
  ...[[122.05, 17.9, 1.3], [121.95, 17.3, 1.5], [121.75, 16.6, 1.6], [121.55, 15.9, 1.4], [121.45, 15.25, 1.2], [121.5, 14.7, 1.0]].map(([lon, lat, size]) => ({ name: "Sierra Madre", kind: "range" as const, lon: lon ?? 0, lat: lat ?? 0, size: size ?? 1 })),
  ...[[120.2, 15.6, 1.0], [120.15, 15.25, 1.0]].map(([lon, lat, size]) => ({ name: "Zambales Mountains", kind: "range" as const, lon: lon ?? 0, lat: lat ?? 0, size: size ?? 1 })),
  ...[[121.0, 13.25, 1.3], [122.2, 11.25, 1.0], [122.1, 11.6, 0.9], [118.75, 9.85, 1.0], [117.6, 8.8, 1.0], [124.95, 8.05, 1.2], [125.15, 7.7, 1.3], [124.6, 8.35, 1.0], [126.1, 8.2, 1.0], [125.0, 11.1, 0.8]].map(([lon, lat, size]) => ({ name: "Highlands", kind: "range" as const, lon: lon ?? 0, lat: lat ?? 0, size: size ?? 1 })),
  { name: "Mount Pinatubo", kind: "volcano", lon: 120.35, lat: 15.14, size: 1.3 },
  { name: "Mayon Volcano", kind: "volcano", lon: 123.685, lat: 13.257, size: 2.0 },
  { name: "Kanlaon Volcano", kind: "volcano", lon: 123.13, lat: 10.41, size: 1.7 },
  { name: "Mount Apo", kind: "volcano", lon: 125.27, lat: 6.99, size: 2.3 },
  { name: "Taal Lake", kind: "lake", lon: 120.995, lat: 14.0, size: 0.12, stretch: 1.1 },
  { name: "Laguna de Bay", kind: "lake", lon: 121.25, lat: 14.36, size: 0.17, stretch: 1.5 },
  { name: "Lake Lanao", kind: "lake", lon: 124.25, lat: 7.88, size: 0.12, stretch: 1.3 },
];
