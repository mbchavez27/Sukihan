import type { DecorId, StageLevel } from "@/features/restaurant";

/**
 * How far the middle of the road is from your front wall. The strip in between is sidewalk,
 * where the line waits, so nobody queues on the asphalt.
 */
export const ROAD_OFFSET = 3.9;
export const ROAD_WIDTH = 3.2;

/** Free props that come with each kind of place. */
export type PropKind = "ulam-board" | "a-frame" | "kaldero" | "fan" | "water" | "tricycle" | "bawal" | "price-cards" | "turo-turo" | "menu-board" | "heritage-plaque";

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
  /** Where the unli rice station stands once you buy it: on the left wall, past the mural, clear of the cleaners' posts. */
  readonly riceStation: Spot & { readonly rot: number };
  /** Free props that come with the place: the ulam board, kaldero, fan, tricycle and so on. */
  readonly props: ReadonlyArray<Spot & { readonly kind: PropKind; readonly rot?: number }>;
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
      banderitas: { x: 0, z: (diningTop + front) / 2 },
      sorbetes: { x: -width / 2 + 0.9, z: front + 1.0 },
      capiz: { x: 0, z: diningTop + (rows - 1) * rowPitch * 0.5 + 1.4 },
    },
    riceStation: { x: -width / 2 + 0.45, z: wallZ + 3.4, rot: Math.PI / 2 },
    props: propsFor(stage, width, back, front, wallZ),
  };
}

function propsFor(stage: StageLevel, width: number, back: number, front: number, wallZ: number): Layout["props"] {
  const left = -width / 2, right = width / 2;
  // Parked at the curb, nose along the road.
  const street = { kind: "tricycle" as const, x: left - 1.4, z: front + ROAD_OFFSET - ROAD_WIDTH / 2 - 0.5, rot: 0 };
  switch (stage) {
    case 0: return [
      { kind: "a-frame", x: left + 1.4, z: front + 0.35, rot: 0.2 },
      { kind: "price-cards", x: left + 2.4, z: front + 0.25 },
      // The turo-turo counter runs front to back along the side, clear of the stoves.
      { kind: "turo-turo", x: right - 0.45, z: back + 1.55, rot: -Math.PI / 2 },
      { kind: "water", x: left + 0.4, z: back + 0.5 },
      { kind: "bawal", x: right - 0.7, z: back + 0.05 },
      street,
    ];
    case 1: return [
      { kind: "ulam-board", x: (left + -1.1) / 2, z: wallZ + 0.09 },
      { kind: "turo-turo", x: 1.75, z: wallZ - 0.75 },
      { kind: "fan", x: right - 0.5, z: wallZ + 0.7, rot: -0.6 },
      { kind: "water", x: left + 0.4, z: wallZ + 0.4 },
      { kind: "bawal", x: left + 0.06, z: front - 2.2, rot: Math.PI / 2 },
      street,
    ];
    case 2: return [
      { kind: "menu-board", x: (left + -1.1) / 2, z: wallZ + 0.09 },
      { kind: "kaldero", x: 1.7, z: wallZ - 0.75 },
      { kind: "fan", x: left + 0.45, z: front - 1.5, rot: 0.6 },
      { kind: "water", x: left + 0.4, z: wallZ + 0.4 },
      street,
    ];
    case 3: return [
      { kind: "heritage-plaque", x: (left + -1.1) / 2, z: wallZ + 0.09 },
      { kind: "kaldero", x: 1.7, z: wallZ - 0.75 },
    ];
  }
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
