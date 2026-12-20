/** The four places your restaurant grows through. Moving up raises the caps and the rent. */
export interface Stage {
  readonly name: string;
  readonly maxTables: number;
  readonly maxStoves: number;
  /** Rent and utilities per day. */
  readonly rent: number;
  /** Decor points needed for the place to feel fully cozy. */
  readonly ambienceNeeded: number;
  /** Price to move here from the stage before. */
  readonly moveCost: number;
}

export const STAGES = [
  { name: "Street stall", maxTables: 3, maxStoves: 2, rent: 150, ambienceNeeded: 3, moveCost: 0 },
  { name: "Carinderia", maxTables: 8, maxStoves: 3, rent: 500, ambienceNeeded: 7, moveCost: 25_000 },
  { name: "Restaurant", maxTables: 14, maxStoves: 5, rent: 1500, ambienceNeeded: 13, moveCost: 90_000 },
  { name: "Big restaurant", maxTables: 20, maxStoves: 6, rent: 3500, ambienceNeeded: 20, moveCost: 250_000 },
] as const satisfies ReadonlyArray<Stage>;

export type StageLevel = 0 | 1 | 2 | 3;
export const LAST_STAGE: StageLevel = 3;
export const stageOf = (level: StageLevel): Stage => STAGES[level];
