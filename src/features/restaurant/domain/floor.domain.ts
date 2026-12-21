import type { GameState } from "../state/game-state";
import { hasUpgrade } from "./upgrades.domain";
import { stageOf, type StageLevel, type TableKind } from "./stages";

/**
 * The floor plan: where tables, stoves and floor decor stand, on a grid of half-metre tiles.
 * How many tables fit is decided here: one more can go in while there's a free spot that
 * still leaves a walkway from the door to the kitchen and to every table.
 */
export const CELL = 0.5;

export interface Spot { readonly x: number; readonly z: number }
/** A tile, counted from the back-left corner of the room. Pieces are placed by their back-left tile. */
export interface Cell { readonly c: number; readonly r: number }

/** Decor that stands on the floor, so the player places it. Wall and ceiling decor stays put. */
export const FLOOR_ITEMS = ["plants", "aquarium", "rice"] as const;
export type FloorItemId = (typeof FLOOR_ITEMS)[number];

export interface FloorPlan {
  readonly stage: StageLevel;
  readonly tables: ReadonlyArray<Cell>;
  readonly stoves: ReadonlyArray<Cell>;
  readonly items: Readonly<Partial<Record<FloorItemId, Cell>>>;
}

export type Piece = { readonly kind: "table"; readonly index: number } | { readonly kind: "stove"; readonly index: number } | { readonly kind: "item"; readonly id: FloorItemId };

export type PlaceCheck = { readonly ok: true } | { readonly ok: false; readonly reason: string };

// ---------- the room ----------

/** Fixed points of a room that the 3D view and the grid both use. */
export interface Room {
  readonly stage: StageLevel;
  readonly width: number;
  readonly depth: number;
  readonly back: number;
  readonly front: number;
  /** Where the kitchen ends and the dining room starts (a wall, except at the stall). */
  readonly wallZ: number;
  readonly walls: boolean;
  readonly tableKind: TableKind;
  readonly door: Spot;
  /** Where servers pick up plates. */
  readonly pass: Spot;
  /** The kitchen window and door in the kitchen wall (none at the stall). */
  readonly kitchenWall?: { readonly windowFrom: number; readonly windowTo: number; readonly doorX: number };
}

export function roomOf(stage: StageLevel): Room {
  const st = stageOf(stage);
  const back = -st.depth / 2, front = st.depth / 2, wallZ = back + st.kitchenDepth;
  return {
    stage, width: st.width, depth: st.depth, back, front, wallZ, walls: st.walls, tableKind: st.tableKind,
    door: { x: st.width / 2 - 0.8, z: front },
    pass: stage === 0 ? { x: 0.6, z: wallZ - 0.2 } : { x: 0.1, z: wallZ + 0.45 },
    kitchenWall: stage === 0 ? undefined : { windowFrom: -1.1, windowTo: 1.3, doorX: st.width / 2 - 1.3 },
  };
}

/** A box on the floor in metres. */
export interface Rect { readonly x1: number; readonly z1: number; readonly x2: number; readonly z2: number }
const around = (x: number, z: number, w: number, d: number): Rect => ({ x1: x - w / 2, z1: z - d / 2, x2: x + w / 2, z2: z + d / 2 });

/**
 * Things that come with the room and can't be moved: kitchen fixtures, the water dispenser, the fan.
 * The 3D view puts its props inside these (a unit test checks).
 */
export function fixturesOf(stage: StageLevel): ReadonlyArray<Rect> {
  const { width, back, wallZ, front } = roomOf(stage);
  const left = -width / 2, right = width / 2;
  const kitchen = stage === 0 ? [
    around(left + 0.4, back + 0.5, 0.5, 0.5), // water
    around(right - 0.45, back + 1.55, 0.6, 1.1), // turo-turo counter, turned along the side
  ] : [
    around(left + 0.55, back + 0.5, 0.9, 0.8), // fridge
    around(right - 0.75, back + 0.45, 1.2, 0.7), // sink
    around(0.1, wallZ - 0.75, 1.7, 0.7), // prep table
    around(stage === 1 ? 1.75 : 1.7, wallZ - 0.75, 1.1, 0.6), // turo-turo or kaldero
  ];
  const dining = stage === 1 ? [around(right - 0.5, wallZ + 0.7, 0.6, 0.6), around(left + 0.4, wallZ + 0.4, 0.5, 0.5)]
    : stage === 2 ? [around(left + 0.45, front - 1.5, 0.6, 0.6), around(left + 0.4, wallZ + 0.4, 0.5, 0.5)]
    : [];
  return [...kitchen, ...dining];
}

/** Spots that must stay open: in front of the door, the pass, and the kitchen door. */
function keepClearOf(stage: StageLevel): ReadonlyArray<Rect> {
  const { door, pass, wallZ, kitchenWall } = roomOf(stage);
  const clear: Rect[] = [{ x1: door.x - 0.5, z1: door.z - 1.0, x2: door.x + 0.5, z2: door.z }];
  if (kitchenWall) {
    clear.push({ x1: kitchenWall.windowFrom - 0.3, z1: wallZ, x2: kitchenWall.windowTo + 0.3, z2: wallZ + 1.0 });
    clear.push({ x1: kitchenWall.doorX - 0.45, z1: wallZ - 0.6, x2: kitchenWall.doorX + 0.45, z2: wallZ + 0.6 });
  } else clear.push({ x1: pass.x - 1.0, z1: wallZ, x2: pass.x + 1.0, z2: wallZ + 0.5 });
  return clear;
}

// ---------- the grid ----------

const enum Zone { None = 0, Dining = 1, Kitchen = 2 }
const enum Block { Free = 0, Fixture = 1, KeepClear = 2 }

interface Grid {
  readonly room: Room;
  readonly cols: number;
  readonly rows: number;
  readonly x0: number;
  readonly z0: number;
  readonly zone: Uint8Array;
  readonly block: Uint8Array;
  /** The kitchen row along the back wall, where stoves go. */
  readonly stoveRow: number;
  readonly doorCell: Cell;
  readonly passCell: Cell;
}

const grids = new Map<StageLevel, Grid>();

function gridOf(stage: StageLevel): Grid {
  const cached = grids.get(stage);
  if (cached) return cached;
  const room = roomOf(stage);
  const cols = Math.floor(room.width / CELL + 1e-6), rows = Math.floor(room.depth / CELL + 1e-6);
  const x0 = -(cols * CELL) / 2, z0 = room.back + (room.depth - rows * CELL) / 2;
  const gap = room.walls ? 0.05 : 0;
  const zone = new Uint8Array(cols * rows), block = new Uint8Array(cols * rows);
  let stoveRow = -1;
  for (let r = 0; r < rows; r++) {
    const top = z0 + r * CELL, bottom = top + CELL;
    for (let c = 0; c < cols; c++) {
      const z = bottom <= room.wallZ - gap + 1e-6 ? Zone.Kitchen : top >= room.wallZ + gap - 1e-6 && bottom <= room.front - gap + 1e-6 ? Zone.Dining : Zone.None;
      zone[r * cols + c] = z;
      if (z === Zone.Kitchen && stoveRow < 0) stoveRow = r;
    }
  }
  const mark = (rects: ReadonlyArray<Rect>, kind: Block) => {
    for (const rc of rects) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x1 = x0 + c * CELL, z1 = z0 + r * CELL;
      // Touching a box isn't overlapping it.
      if (x1 < rc.x2 - 0.02 && x1 + CELL > rc.x1 + 0.02 && z1 < rc.z2 - 0.02 && z1 + CELL > rc.z1 + 0.02) block[r * cols + c] = Math.max(block[r * cols + c] ?? 0, kind);
    }
  };
  mark(keepClearOf(stage), Block.KeepClear);
  mark(fixturesOf(stage), Block.Fixture);
  const cellAt = (x: number, z: number, want: Zone): Cell => {
    let best: Cell = { c: 0, r: 0 }, bestD = Infinity;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (zone[r * cols + c] !== want) continue;
      const d = Math.hypot(x0 + (c + 0.5) * CELL - x, z0 + (r + 0.5) * CELL - z);
      if (d < bestD) { bestD = d; best = { c, r }; }
    }
    return best;
  };
  const grid: Grid = {
    room, cols, rows, x0, z0, zone, block, stoveRow,
    doorCell: cellAt(room.door.x, room.door.z, Zone.Dining),
    passCell: cellAt(room.pass.x, room.pass.z, Zone.Dining),
  };
  grids.set(stage, grid);
  return grid;
}

/** The size of the grid, for drawing it. */
export function gridSize(stage: StageLevel): { cols: number; rows: number; x0: number; z0: number } {
  const g = gridOf(stage);
  return { cols: g.cols, rows: g.rows, x0: g.x0, z0: g.z0 };
}

/** Whether a tile is floor something can stand on (free of fixtures and keep-clear spots). */
export function isOpenTile(stage: StageLevel, cell: Cell): "dining" | "kitchen" | undefined {
  const g = gridOf(stage);
  if (cell.c < 0 || cell.r < 0 || cell.c >= g.cols || cell.r >= g.rows) return undefined;
  const i = cell.r * g.cols + cell.c;
  if (g.block[i] !== Block.Free) return undefined;
  return g.zone[i] === Zone.Dining ? "dining" : g.zone[i] === Zone.Kitchen ? "kitchen" : undefined;
}

// ---------- pieces ----------

/** Every third table is a two-top (except booths), so seating parties is a little puzzle. */
export const seatsAtTable = (kind: TableKind, index: number): number => (kind !== "booth" && index % 3 === 1 ? 2 : 4);

/** Tiles a piece covers, chairs and the cook's standing spot included. */
export function footprint(stage: StageLevel, piece: Piece): { readonly w: number; readonly h: number } {
  switch (piece.kind) {
    case "table": {
      const kind = stageOf(stage).tableKind;
      return kind === "booth" ? { w: 3, h: 4 } : seatsAtTable(kind, piece.index) === 2 ? { w: 3, h: 2 } : { w: 3, h: 3 };
    }
    case "stove": return { w: 2, h: 3 };
    case "item": return piece.id === "plants" ? { w: 2, h: 1 } : piece.id === "aquarium" ? { w: 3, h: 2 } : { w: 2, h: 2 };
  }
}

const zoneFor = (piece: Piece): Zone => (piece.kind === "stove" ? Zone.Kitchen : Zone.Dining);

export const positionOf = (plan: FloorPlan, piece: Piece): Cell | undefined =>
  piece.kind === "table" ? plan.tables[piece.index] : piece.kind === "stove" ? plan.stoves[piece.index] : plan.items[piece.id];

const samePiece = (a: Piece, b: Piece): boolean =>
  a.kind === b.kind && (a.kind === "item" ? a.id === (b as { id: FloorItemId }).id : a.index === (b as { index: number }).index);

function piecesOf(plan: FloorPlan): Array<{ piece: Piece; at: Cell }> {
  return [
    ...plan.tables.map((at, index) => ({ piece: { kind: "table" as const, index }, at })),
    ...plan.stoves.map((at, index) => ({ piece: { kind: "stove" as const, index }, at })),
    ...FLOOR_ITEMS.flatMap((id) => { const at = plan.items[id]; return at ? [{ piece: { kind: "item" as const, id }, at }] : []; }),
  ];
}

/** Which piece stands on each tile (-1 for none), leaving `skip` out. */
function occupancy(g: Grid, plan: FloorPlan, skip?: Piece): Int16Array {
  const occ = new Int16Array(g.cols * g.rows).fill(-1);
  piecesOf(plan).forEach(({ piece, at }, k) => {
    if (skip && samePiece(piece, skip)) return;
    const { w, h } = footprint(plan.stage, piece);
    for (let r = at.r; r < at.r + h; r++) for (let c = at.c; c < at.c + w; c++) if (c >= 0 && r >= 0 && c < g.cols && r < g.rows) occ[r * g.cols + c] = k;
  });
  return occ;
}

/** Cheap checks: on the grid, in the right part of the room, nothing in the way. */
function fits(g: Grid, occ: Int16Array, stage: StageLevel, piece: Piece, at: Cell): PlaceCheck {
  const { w, h } = footprint(stage, piece);
  if (piece.kind === "stove" && at.r !== g.stoveRow) return { ok: false, reason: "Stoves go against the back wall of the kitchen" };
  if (at.c < 0 || at.r < 0 || at.c + w > g.cols || at.r + h > g.rows) return { ok: false, reason: "Doesn't fit there" };
  const want = zoneFor(piece);
  for (let r = at.r; r < at.r + h; r++) for (let c = at.c; c < at.c + w; c++) {
    const i = r * g.cols + c;
    if (g.zone[i] !== want) return { ok: false, reason: want === Zone.Kitchen ? "Stoves stay in the kitchen" : "That's not dining room floor" };
    if ((occ[i] ?? -1) >= 0 || g.block[i] === Block.Fixture) return { ok: false, reason: "Something's already there" };
    if (g.block[i] === Block.KeepClear) return { ok: false, reason: "Keep the door and the pass clear" };
  }
  return { ok: true };
}

/** The walkway rule: from the door you can reach the pass and stand next to every table. */
function walkable(g: Grid, plan: FloorPlan, occ: Int16Array): PlaceCheck {
  const free = (i: number) => g.zone[i] === Zone.Dining && (occ[i] ?? -1) < 0 && g.block[i] !== Block.Fixture;
  const start = g.doorCell.r * g.cols + g.doorCell.c;
  if (!free(start)) return { ok: false, reason: "Keep a path to the door" };
  const seen = new Uint8Array(g.cols * g.rows);
  const queue = [start];
  seen[start] = 1;
  while (queue.length) {
    const i = queue.pop() as number;
    const c = i % g.cols, r = (i - c) / g.cols;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nc = c + dc, nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= g.cols || nr >= g.rows) continue;
      const n = nr * g.cols + nc;
      if (!seen[n] && free(n)) { seen[n] = 1; queue.push(n); }
    }
  }
  if (!seen[g.passCell.r * g.cols + g.passCell.c]) return { ok: false, reason: "Keep a path from the door to the kitchen" };
  for (let t = 0; t < plan.tables.length; t++) {
    const at = plan.tables[t] as Cell;
    const { w, h } = footprint(plan.stage, { kind: "table", index: t });
    let reached = false;
    for (let r = at.r - 1; r <= at.r + h && !reached; r++) for (let c = at.c - 1; c <= at.c + w && !reached; c++) {
      const edge = (r === at.r - 1 || r === at.r + h) !== (c === at.c - 1 || c === at.c + w);
      if (edge && c >= 0 && r >= 0 && c < g.cols && r < g.rows && seen[r * g.cols + c]) reached = true;
    }
    if (!reached) return { ok: false, reason: "Staff can't reach a table there. Leave a walkway" };
  }
  return { ok: true };
}

const withPiece = (plan: FloorPlan, piece: Piece, at: Cell): FloorPlan => {
  switch (piece.kind) {
    case "table": { const tables = [...plan.tables]; tables[piece.index] = at; return { ...plan, tables }; }
    case "stove": { const stoves = [...plan.stoves]; stoves[piece.index] = at; return { ...plan, stoves }; }
    case "item": return { ...plan, items: { ...plan.items, [piece.id]: at } };
  }
};

/** Whether a piece can stand at `at` (moving it there if it's already in the plan). */
export function canPlace(plan: FloorPlan, piece: Piece, at: Cell): PlaceCheck {
  const g = gridOf(plan.stage);
  const fit = fits(g, occupancy(g, plan, piece), plan.stage, piece, at);
  if (!fit.ok) return fit;
  const next = withPiece(plan, piece, at);
  return walkable(g, next, occupancy(g, next));
}

/** Moves a piece if the rules allow it. */
export function movePiece(plan: FloorPlan, piece: Piece, at: Cell): { readonly ok: true; readonly plan: FloorPlan } | { readonly ok: false; readonly reason: string } {
  const check = canPlace(plan, piece, at);
  return check.ok ? { ok: true, plan: withPiece(plan, piece, at) } : check;
}

/** Where a piece lands when the player taps a tile: centred on it (stoves stay against the back wall). */
export function anchorAt(stage: StageLevel, piece: Piece, tile: Cell): Cell {
  const { w, h } = footprint(stage, piece);
  return piece.kind === "stove" ? { c: tile.c - Math.floor((w - 1) / 2), r: gridOf(stage).stoveRow } : { c: tile.c - Math.floor((w - 1) / 2), r: tile.r - Math.floor((h - 1) / 2) };
}

/** The tile under a point on the floor, in metres. */
export function tileAt(stage: StageLevel, x: number, z: number): Cell {
  const g = gridOf(stage);
  return { c: Math.floor((x - g.x0) / CELL), r: Math.floor((z - g.z0) / CELL) };
}

/** A name for a piece, for buttons and screen readers. */
export function pieceName(piece: Piece): string {
  switch (piece.kind) {
    case "table": return `Table ${piece.index + 1}`;
    case "stove": return `Stove ${piece.index + 1}`;
    case "item": return piece.id === "plants" ? "Potted plants" : piece.id === "aquarium" ? "Aquarium" : "Unli rice station";
  }
}

/** Every piece in the plan with where it stands. */
export const placedPieces = (plan: FloorPlan): ReadonlyArray<{ readonly piece: Piece; readonly at: Cell }> => piecesOf(plan);

// ---------- placing new pieces ----------

/** Where a piece would ideally go, so new things land somewhere sensible. */
function idealSpot(g: Grid, piece: Piece): Spot {
  const { room } = g;
  switch (piece.kind) {
    case "table": return { x: room.pass.x, z: room.wallZ };
    case "stove": {
      const max = stageOf(room.stage).maxStoves;
      const from = room.stage === 0 ? -room.width / 2 + 0.9 : -room.width / 2 + 2.1, to = -from;
      return { x: max < 2 ? from : from + (piece.index * (to - from)) / (max - 1), z: room.back };
    }
    case "item":
      return piece.id === "plants" ? { x: -room.width / 2, z: room.front }
        : piece.id === "aquarium" ? { x: room.width / 2, z: room.wallZ + 1.4 }
        : { x: -room.width / 2, z: room.wallZ + 3.4 };
  }
}

/** True when nothing else stands within one tile of the piece, so the room doesn't feel cramped. */
function roomy(g: Grid, occ: Int16Array, w: number, h: number, at: Cell): boolean {
  for (let r = at.r - 1; r <= at.r + h; r++) for (let c = at.c - 1; c <= at.c + w; c++) {
    if (c < 0 || r < 0 || c >= g.cols || r >= g.rows) continue;
    if ((occ[r * g.cols + c] ?? -1) >= 0) return false;
  }
  return true;
}

/** The best free spot for a piece: roomy spots first, nearest to where it ideally goes. Undefined when nothing fits. */
export function placeNew(plan: FloorPlan, piece: Piece): Cell | undefined {
  const g = gridOf(plan.stage);
  const occ = occupancy(g, plan, piece);
  const { w, h } = footprint(plan.stage, piece);
  const ideal = idealSpot(g, piece);
  const candidates: Array<{ at: Cell; roomy: boolean; score: number }> = [];
  for (let r = 0; r + h <= g.rows; r++) for (let c = 0; c + w <= g.cols; c++) {
    const at = { c, r };
    if (!fits(g, occ, plan.stage, piece, at).ok) continue;
    const x = g.x0 + (c + w / 2) * CELL, z = g.z0 + (r + h / 2) * CELL;
    // Tables fill from the kitchen forward, then out from the middle.
    const score = piece.kind === "table" ? r * 100 + Math.abs(x - ideal.x) : Math.hypot(x - ideal.x, z - ideal.z);
    candidates.push({ at, roomy: roomy(g, occ, w, h, at), score });
  }
  candidates.sort((a, b) => Number(b.roomy) - Number(a.roomy) || a.score - b.score);
  for (const { at } of candidates) {
    const next = withPiece(plan, piece, at);
    if (walkable(g, next, occupancy(g, next)).ok) return at;
  }
  return undefined;
}

/** For pieces that must exist but don't fit (a hand-edited save): any spot in the right zone. */
function forcePlace(plan: FloorPlan, piece: Piece): Cell {
  const g = gridOf(plan.stage);
  const { w, h } = footprint(plan.stage, piece);
  for (let r = 0; r + h <= g.rows; r++) for (let c = 0; c + w <= g.cols; c++) {
    if (g.zone[r * g.cols + c] === zoneFor(piece) && (piece.kind !== "stove" || r === g.stoveRow)) return { c, r };
  }
  return { c: 0, r: 0 };
}

const emptyPlan = (stage: StageLevel): FloorPlan => ({ stage, tables: [], stoves: [], items: {} });

/** The floor items a player owns right now. */
export function ownedFloorItems(s: GameState): FloorItemId[] {
  return FLOOR_ITEMS.filter((id) => (id === "rice" ? s.stage >= 1 && hasUpgrade(s, "unli") : s.decor.includes(id)));
}

const plans = new Map<string, FloorPlan>();

/**
 * The floor plan for the game as it is: the saved one, with any newly bought pieces placed and
 * anything no longer owned removed. After a move it starts fresh in the new room.
 */
export function floorFor(s: GameState): FloorPlan {
  const owned = ownedFloorItems(s);
  const saved = s.floor?.stage === s.stage ? s.floor : undefined;
  const key = `${s.stage}|${s.tables}|${s.stoves}|${owned.join(",")}|${saved ? JSON.stringify(saved) : ""}`;
  const cached = plans.get(key);
  if (cached) return cached;
  let plan: FloorPlan = saved
    ? { stage: s.stage, tables: saved.tables.slice(0, s.tables), stoves: saved.stoves.slice(0, s.stoves), items: Object.fromEntries(owned.flatMap((id) => (saved.items[id] ? [[id, saved.items[id]]] : []))) }
    : emptyPlan(s.stage);
  const add = (piece: Piece) => { plan = withPiece(plan, piece, placeNew(plan, piece) ?? forcePlace(plan, piece)); };
  for (let i = plan.stoves.length; i < s.stoves; i++) add({ kind: "stove", index: i });
  for (let i = plan.tables.length; i < s.tables; i++) add({ kind: "table", index: i });
  for (const id of owned) if (!plan.items[id]) add({ kind: "item", id });
  if (plans.size > 64) plans.clear();
  plans.set(key, plan);
  return plan;
}

/** Writes the current floor plan into the save, so bought pieces keep their spots. */
export function settleFloor(s: GameState): void {
  s.floor = floorFor(s);
}

/** Whether one more table fits, under the stage's safety ceiling. */
export function roomForTable(s: GameState): boolean {
  if (s.tables >= stageOf(s.stage).maxTables) return false;
  return placeNew(floorFor(s), { kind: "table", index: s.tables }) !== undefined;
}

const fitCounts = new Map<StageLevel, number>();
/** How many tables fit in a stage's room with the usual placement, for the "Move to…" card. */
export function tablesThatFit(stage: StageLevel): number {
  const known = fitCounts.get(stage);
  if (known !== undefined) return known;
  let plan = emptyPlan(stage);
  for (let i = 0; i < stageOf(stage).maxStoves; i++) plan = withPiece(plan, { kind: "stove", index: i }, placeNew(plan, { kind: "stove", index: i }) ?? forcePlace(plan, { kind: "stove", index: i }));
  let n = 0;
  for (; n < stageOf(stage).maxTables; n++) {
    const at = placeNew(plan, { kind: "table", index: n });
    if (!at) break;
    plan = withPiece(plan, { kind: "table", index: n }, at);
  }
  fitCounts.set(stage, n);
  return n;
}

// ---------- world positions ----------

/** The middle of a piece in metres, for the 3D view. Stoves sit against the back wall. */
export function spotOf(stage: StageLevel, piece: Piece, at: Cell): Spot {
  const g = gridOf(stage);
  const { w, h } = footprint(stage, piece);
  const x = g.x0 + (at.c + w / 2) * CELL;
  return piece.kind === "stove" ? { x, z: g.room.back + 0.55 } : { x, z: g.z0 + (at.r + h / 2) * CELL };
}

export interface FloorSpots {
  readonly tables: ReadonlyArray<Spot>;
  readonly stoves: ReadonlyArray<Spot>;
  readonly items: Readonly<Partial<Record<FloorItemId, Spot>>>;
}

export function floorSpots(plan: FloorPlan): FloorSpots {
  return {
    tables: plan.tables.map((at, index) => spotOf(plan.stage, { kind: "table", index }, at)),
    stoves: plan.stoves.map((at, index) => spotOf(plan.stage, { kind: "stove", index }, at)),
    items: Object.fromEntries(FLOOR_ITEMS.flatMap((id) => { const at = plan.items[id]; return at ? [[id, spotOf(plan.stage, { kind: "item", id }, at)]] : []; })),
  };
}
