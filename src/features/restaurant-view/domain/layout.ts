import { roomOf, seatsAtTable, type DecorId, type Spot, type StageLevel, type TableKind } from "@/features/restaurant";

/**
 * How far the middle of the road is from your front wall. The strip in between is sidewalk,
 * where the line waits, so nobody queues on the asphalt.
 */
export const ROAD_OFFSET = 3.9;
export const ROAD_WIDTH = 3.2;

/** Free props that come with each kind of place. */
export type PropKind = "ulam-board" | "a-frame" | "kaldero" | "fan" | "water" | "tricycle" | "bawal" | "price-cards" | "turo-turo" | "menu-board" | "heritage-plaque";

export type { Spot, TableKind } from "@/features/restaurant";
export interface Seat extends Spot { readonly facing: number; readonly table: number }

/** Where everything goes for one stage of the restaurant, in metres. Back wall at -depth/2, street at +depth/2. */
export interface Layout {
  readonly width: number;
  readonly depth: number;
  readonly walls: boolean;
  readonly tableKind: TableKind;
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
  /** Wall, ceiling and street decor. Floor decor (plants, aquarium, rice station) stands where the floor plan puts it. */
  readonly decor: Readonly<Record<Exclude<DecorId, "plants" | "aquarium">, Spot>>;
  /** Free props that come with the place: the ulam board, kaldero, fan, tricycle and so on. */
  readonly props: ReadonlyArray<Spot & { readonly kind: PropKind; readonly rot?: number }>;
}

export function layoutFor(stage: StageLevel): Layout {
  const room = roomOf(stage);
  const { width, depth, back, front, wallZ, door } = room;
  const diningMid = (wallZ + front) / 2;
  const kitchenWall = room.kitchenWall ? { z: wallZ, ...room.kitchenWall } : undefined;
  const kitchenProps: Layout["kitchenProps"] = stage === 0 ? [] : [
    { kind: "fridge", x: -width / 2 + 0.55, z: back + 0.5 },
    { kind: "sink", x: width / 2 - 0.75, z: back + 0.45 },
    { kind: "shelf", x: -width / 2 + 1.35, z: back + 0.25 },
    { kind: "prep", x: 0.1, z: wallZ - 0.75 },
  ];
  return {
    width, depth, walls: room.walls, tableKind: room.tableKind, kitchenWall, kitchenProps,
    pass: room.pass,
    door,
    streetLeft: { x: -width / 2 - 1.5, z: front + 1.3 },
    streetRight: { x: width / 2 + 1.5, z: front + 1.3 },
    queue: Array.from({ length: 10 }, (_, i): Spot => ({ x: door.x + 0.2 - i * 0.55, z: front + 0.75 })),
    decor: {
      parol: { x: 0, z: front - 0.2 },
      signboard: { x: 0, z: back - 0.12 },
      lights: { x: -width / 2 + 0.05, z: 0 },
      mural: { x: -width / 2 + 0.12, z: wallZ + 2.2 },
      aircon: { x: -width / 2 + 0.2, z: wallZ + 0.8 },
      chandelier: { x: -0.3, z: diningMid - 0.4 },
      banderitas: { x: 0, z: diningMid },
      sorbetes: { x: -width / 2 + 0.9, z: front + 1.0 },
      capiz: { x: 0, z: diningMid + 1.0 },
    },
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

/** Seats around tables standing at `spots`, in table order. */
export function seatsFor(kind: TableKind, spots: ReadonlyArray<Spot>): Seat[] {
  return spots.flatMap((t, i) => {
    if (kind === "booth") return boothSeats(t, i);
    const four = fourSeats(t, i);
    return seatsAtTable(kind, i) === 2 ? four.slice(0, 2) : four;
  });
}
