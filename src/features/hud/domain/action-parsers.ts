import { DISHES, FORMAT_IDS, INGREDIENT_TIERS, ISLAND_GROUPS, TECHS, isCityId, type CityId, type DishId, type FormatId, type IngredientTier, type IslandGroup, type MarketingLevel, type TechId } from "@/features/game-data";
import { SPEEDS, type Speed, type StaffRole } from "@/features/simulation";

/** Guards for values read back from data-* attributes. The DOM is a boundary, so nothing is cast unchecked. */
const oneOf = <T extends string>(list: ReadonlyArray<T>) => (v: string | undefined): T | undefined => (v !== undefined && (list as ReadonlyArray<string>).includes(v) ? (v as T) : undefined);

export const parseCity = (v: string | undefined): CityId | undefined => (v !== undefined && isCityId(v) ? v : undefined);
export const parseFormat = oneOf<FormatId>(FORMAT_IDS);
export const parseRole = oneOf<StaffRole>(["cooks", "servers", "cleaners"]);
export const parseDish = oneOf<DishId>(DISHES.map((d) => d.id));
export const parseTech = oneOf<TechId>(TECHS.map((t) => t.id));
export const parseGroup = oneOf<IslandGroup>(ISLAND_GROUPS);
export const parseTier = oneOf<IngredientTier>(Object.keys(INGREDIENT_TIERS) as IngredientTier[]);
export const parseUpgrade = oneOf<"seat" | "kitchen">(["seat", "kitchen"]);

export function parseSpeed(v: string | undefined): Speed | undefined {
  const n = Number(v);
  return SPEEDS.find((s) => s === n);
}
export function parseMarketing(v: string | undefined): MarketingLevel | undefined {
  const n = Number(v);
  return n === 0 || n === 1 || n === 2 || n === 3 ? n : undefined;
}
export function parseId(v: string | undefined): number | undefined {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}
