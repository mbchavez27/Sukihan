import type { DecorId } from "@/features/restaurant";

export interface Spot { readonly x: number; readonly z: number }
export interface Seat extends Spot { readonly facing: number; readonly table: number }
export type TableKind = "plastic" | "wood" | "booth";

/** Where everything goes for one stage of the restaurant, in metres. Back wall at -depth/2, street at +depth/2. */
export interface Layout {
  readonly width: number;
  readonly depth: number;
  readonly walls: boolean;
  readonly tableKind: TableKind;
  /** One slot per table the stage can hold; tables fill them in order. */
  readonly tableSlots: ReadonlyArray<Spot>;
  readonly stoveSlots: ReadonlyArray<Spot>;
  /** Where servers pick up plates, on the dining side of the kitchen window. */
  readonly pass: Spot;
  /** The wall that closes the kitchen off from the dining room (none for the street stall). */
  readonly kitchenWall?: { readonly z: number; readonly windowFrom: number; readonly windowTo: number; readonly doorX: number };
  /** Back-of-house fixtures along the side walls of the kitchen. */
  readonly kitchenProps: ReadonlyArray<Spot & { readonly kind: "fridge" | "sink" | "prep" | "shelf" }>;
  readonly door: Spot;
  /** Where customers appear and disappear on the street. */
  readonly streetLeft: Spot;
  readonly streetRight: Spot;
  readonly queue: ReadonlyArray<Spot>;
  readonly decor: Readonly<Record<DecorId, Spot>>;
}

const SIZES = [
  { width: 6.4, depth: 6, walls: false, kind: "plastic" },
  { width: 8.4, depth: 9.4, walls: true, kind: "plastic" },
  { width: 10.6, depth: 11.4, walls: true, kind: "wood" },
  { width: 13, depth: 13.4, walls: true, kind: "booth" },
] as const;
const MAX_TABLES = [3, 8, 14, 20] as const;
const MAX_STOVES = [2, 3, 5, 6] as const;
const KITCHEN_DEPTH = [2, 2.8, 3, 3.2] as const;

export function layoutFor(stage: 0 | 1 | 2 | 3): Layout {
  const size = SIZES[stage];
  const { width, depth } = size;
  const back = -depth / 2, front = depth / 2;
  const tables = MAX_TABLES[stage];
  const pitch = size.kind === "booth" ? 2.1 : 1.85;
  const cols = Math.max(1, Math.floor((width - 1.4) / pitch));
  const rows = Math.ceil(tables / cols);
  const kitchenDepth = KITCHEN_DEPTH[stage];
  const diningTop = back + kitchenDepth + (stage === 0 ? 0.9 : 1.5);
  const rowPitch = Math.min(pitch, (front - 1.6 - diningTop) / Math.max(1, rows - 1 || 1));
  const tableSlots = Array.from({ length: tables }, (_, i): Spot => {
    const col = i % cols, row = Math.floor(i / cols);
    return { x: -((cols - 1) * pitch) / 2 + col * pitch - 0.3, z: diningTop + row * rowPitch };
  });
  const stoves = MAX_STOVES[stage];
  // Stoves line the back wall, leaving the ends of the kitchen for the fridge and sink.
  const stoveFrom = stage === 0 ? -width / 2 + 0.9 : -width / 2 + 2.1, stoveTo = stage === 0 ? width / 2 - 0.9 : width / 2 - 2.1;
  const stoveSlots = Array.from({ length: stoves }, (_, i): Spot => ({ x: stoves < 2 ? stoveFrom : stoveFrom + (i * (stoveTo - stoveFrom)) / (stoves - 1), z: back + 0.55 }));
  const door: Spot = { x: width / 2 - 0.8, z: front };
  const wallZ = back + kitchenDepth;
  const kitchenWall = stage === 0 ? undefined : { z: wallZ, windowFrom: -1.1, windowTo: 1.3, doorX: width / 2 - 1.3 };
  const kitchenProps: Layout["kitchenProps"] = stage === 0 ? [] : [
    { kind: "fridge", x: -width / 2 + 0.55, z: back + 0.5 },
    { kind: "sink", x: width / 2 - 0.75, z: back + 0.45 },
    { kind: "shelf", x: -width / 2 + 1.35, z: back + 0.25 },
    { kind: "prep", x: 0.1, z: wallZ - 0.75 },
  ];
  return {
    width, depth, walls: size.walls, tableKind: size.kind, tableSlots, stoveSlots, kitchenWall, kitchenProps,
    pass: stage === 0 ? { x: 0.6, z: back + kitchenDepth - 0.2 } : { x: 0.1, z: wallZ + 0.45 },
    door,
    streetLeft: { x: -width / 2 - 1.5, z: front + 1.3 },
    streetRight: { x: width / 2 + 1.5, z: front + 1.3 },
    queue: Array.from({ length: 10 }, (_, i): Spot => ({ x: door.x + 0.2 - i * 0.55, z: front + 0.75 })),
    decor: {
      plants: { x: -width / 2 + 0.45, z: front - 0.45 },
      parol: { x: 0, z: front - 0.2 },
      signboard: { x: 0, z: back - 0.12 },
      lights: { x: -width / 2 + 0.05, z: 0 },
      mural: { x: -width / 2 + 0.12, z: back + kitchenDepth + 2.2 },
      aircon: { x: -width / 2 + 0.2, z: back + kitchenDepth + 0.8 },
      aquarium: { x: width / 2 - 0.5, z: back + kitchenDepth + 1.4 },
      chandelier: { x: -0.3, z: diningTop + (rows - 1) * rowPitch * 0.5 },
    },
  };
}

const fourSeats = (t: Spot, table: number): Seat[] => [
  { x: t.x - 0.5, z: t.z, facing: Math.PI / 2, table }, { x: t.x + 0.5, z: t.z, facing: -Math.PI / 2, table },
  { x: t.x, z: t.z - 0.5, facing: 0, table }, { x: t.x, z: t.z + 0.5, facing: Math.PI, table },
];
const boothSeats = (t: Spot, table: number): Seat[] => [
  { x: t.x - 0.32, z: t.z - 0.62, facing: 0, table }, { x: t.x + 0.32, z: t.z - 0.62, facing: 0, table },
  { x: t.x - 0.32, z: t.z + 0.62, facing: Math.PI, table }, { x: t.x + 0.32, z: t.z + 0.62, facing: Math.PI, table },
];

/** Every third table is a two-top (except booths), so seating parties is a little puzzle. */
export const tableSeats = (layout: Layout, table: number): number => (layout.tableKind !== "booth" && table % 3 === 1 ? 2 : 4);

/** Seats around the first `tables` slots. */
export function seatsFor(layout: Layout, tables: number): Seat[] {
  return layout.tableSlots.slice(0, tables).flatMap((t, i) => {
    if (layout.tableKind === "booth") return boothSeats(t, i);
    const four = fourSeats(t, i);
    return tableSeats(layout, i) === 2 ? four.slice(0, 2) : four;
  });
}
