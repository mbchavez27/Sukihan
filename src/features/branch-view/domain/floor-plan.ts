import { FORMATS, type FormatId } from "@/features/game-data";

export interface Spot { readonly x: number; readonly z: number }
export type TableKind = "plastic" | "wood" | "booth" | "round";

export interface TableSpot extends Spot {
  readonly kind: TableKind;
  /** Chair positions around the table, each with the angle the diner faces. */
  readonly seats: ReadonlyArray<Spot & { readonly facing: number }>;
}

/** Where everything stands in a branch, in metres. Back wall at -depth/2, street side at +depth/2. */
export interface FloorPlan {
  readonly width: number;
  readonly depth: number;
  readonly stations: ReadonlyArray<Spot>;
  readonly pass: Spot;
  readonly tables: ReadonlyArray<TableSpot>;
  readonly entrance: Spot;
  readonly queue: ReadonlyArray<Spot>;
  /** Front display or order counter, if the format has one. */
  readonly counter?: Spot & { readonly length: number };
  /** Pickup shelf where riders collect orders (cloud kitchens). */
  readonly dock?: Spot;
}

/** Tables shown on screen are capped so big branches stay readable and cheap to draw. */
export const MAX_VISIBLE_TABLES = 16;
const KITCHEN_DEPTH = 1.8;
const TABLE_KIND: Readonly<Record<FormatId, TableKind>> = { eatery: "plastic", kiosk: "wood", diner: "booth", cloud: "wood", fine: "round" };

const fourSeats = (x: number, z: number, r: number): TableSpot["seats"] => [
  { x: x - r, z, facing: Math.PI / 2 }, { x: x + r, z, facing: -Math.PI / 2 },
  { x, z: z - r, facing: 0 }, { x, z: z + r, facing: Math.PI },
];
const boothSeats = (x: number, z: number): TableSpot["seats"] => [
  { x: x - 0.35, z: z - 0.62, facing: 0 }, { x: x + 0.35, z: z - 0.62, facing: 0 },
  { x: x - 0.35, z: z + 0.62, facing: Math.PI }, { x: x + 0.35, z: z + 0.62, facing: Math.PI },
];

export function tableCountFor(seatCount: number): number {
  return Math.max(1, Math.min(MAX_VISIBLE_TABLES, Math.ceil(seatCount / 4)));
}

export function floorPlan(format: FormatId, seatCount: number, kitchenLevel: number): FloorPlan {
  const f = FORMATS[format];
  const seated = f.layout === "seated";
  const tableCount = seated ? tableCountFor(seatCount) : format === "kiosk" ? 3 : 0;
  const pitch = format === "fine" ? 2.1 : format === "diner" ? 1.9 : 1.6;
  const cols = Math.max(2, Math.ceil(Math.sqrt(tableCount * 1.4)));
  const rows = Math.max(1, Math.ceil(tableCount / cols));
  const width = Math.max(5.5, cols * pitch + 1.6);
  const frontZone = seated ? (format === "eatery" ? 1.6 : 0.8) : 2.6;
  const depth = KITCHEN_DEPTH + rows * pitch + frontZone + 0.8;
  const back = -depth / 2;

  const stationCount = Math.min(6, 1 + kitchenLevel);
  const stations = Array.from({ length: stationCount }, (_, i): Spot => ({ x: -width / 2 + 0.9 + (i * (width - 1.8)) / Math.max(1, stationCount - 1), z: back + 0.75 }));
  const pass: Spot = { x: 0, z: back + KITCHEN_DEPTH };

  const firstRowZ = back + KITCHEN_DEPTH + 0.5 + pitch / 2;
  const tables: TableSpot[] = Array.from({ length: tableCount }, (_, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    // Counter formats keep their few tables by the window, clear of the door on the right.
    const x = seated ? -((cols - 1) * pitch) / 2 + col * pitch : -width / 2 + 1 + i * 1.5;
    const z = seated ? firstRowZ + row * pitch : depth / 2 - 0.9;
    const kind = TABLE_KIND[format];
    return { x, z, kind, seats: kind === "booth" ? boothSeats(x, z) : fourSeats(x, z, format === "fine" ? 0.62 : 0.5) };
  });

  const entrance: Spot = { x: width / 2 - 0.9, z: depth / 2 };
  const queue = Array.from({ length: 8 }, (_, i): Spot => ({ x: entrance.x - (i % 4) * 0.55, z: depth / 2 + 0.6 + Math.floor(i / 4) * 0.55 }));
  const counter = format === "eatery" ? { x: -width / 2 + 1.6, z: depth / 2 - 0.75, length: 2.4 }
    : f.layout === "counter" && format !== "cloud" ? { x: 0, z: back + KITCHEN_DEPTH + 0.9, length: width - 2 } : undefined;
  const dock = format === "cloud" ? { x: 0, z: depth / 2 - 1.2 } : undefined;
  return { width, depth, stations, pass, tables, entrance, queue, counter, dock };
}
