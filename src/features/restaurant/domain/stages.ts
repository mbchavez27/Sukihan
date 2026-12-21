/** The four places your restaurant grows through. Moving up gives you a bigger room and raises the rent. */
export type TableKind = "plastic" | "wood" | "booth";

export interface Stage {
  readonly name: string;
  /**
   * A safety ceiling so the scene stays smooth. The real limit is how many tables fit on the floor
   * with a walkway (see floor.domain), which players reach long before this.
   */
  readonly maxTables: number;
  readonly maxStoves: number;
  /** Rent and utilities per day. */
  readonly rent: number;
  /** Decor points needed for the place to feel fully cozy. */
  readonly ambienceNeeded: number;
  /** Price to move here from the stage before. */
  readonly moveCost: number;
  /** The room, in metres: back wall at -depth/2, street at +depth/2. */
  readonly width: number;
  readonly depth: number;
  /** How deep the kitchen strip along the back wall is. */
  readonly kitchenDepth: number;
  readonly walls: boolean;
  readonly tableKind: TableKind;
}

export const STAGES = [
  { name: "Street stall", maxTables: 10, maxStoves: 2, rent: 150, ambienceNeeded: 3, moveCost: 0, width: 7, depth: 6.8, kitchenDepth: 2, walls: false, tableKind: "plastic" },
  { name: "Carinderia", maxTables: 16, maxStoves: 3, rent: 500, ambienceNeeded: 7, moveCost: 25_000, width: 8.4, depth: 9.4, kitchenDepth: 2.8, walls: true, tableKind: "plastic" },
  { name: "Restaurant", maxTables: 24, maxStoves: 5, rent: 1500, ambienceNeeded: 13, moveCost: 90_000, width: 10.6, depth: 11.4, kitchenDepth: 3, walls: true, tableKind: "wood" },
  { name: "Fine dining", maxTables: 32, maxStoves: 6, rent: 3500, ambienceNeeded: 20, moveCost: 250_000, width: 13, depth: 13.4, kitchenDepth: 3.2, walls: true, tableKind: "booth" },
] as const satisfies ReadonlyArray<Stage>;

export type StageLevel = 0 | 1 | 2 | 3;
export const LAST_STAGE: StageLevel = 3;
export const stageOf = (level: StageLevel): Stage => STAGES[level];
