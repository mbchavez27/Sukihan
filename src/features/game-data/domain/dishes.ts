export type DishId =
  | "adobo" | "silog" | "pancit" | "sinigang" | "lumpia" | "inasal" | "sisig" | "lechon"
  | "halohalo" | "milktea" | "burger" | "karekare" | "bulalo" | "belly" | "steak";

export interface Dish {
  readonly id: DishId;
  readonly name: string;
  readonly price: number;
  readonly cost: number;
  readonly appeal: number;
}

export const DISHES: ReadonlyArray<Dish> = [
  { id: "adobo", name: "Chicken Adobo", price: 120, cost: 42, appeal: 1.0 },
  { id: "silog", name: "Tapsilog", price: 110, cost: 40, appeal: 1.0 },
  { id: "pancit", name: "Pancit Canton", price: 95, cost: 30, appeal: 0.9 },
  { id: "sinigang", name: "Sinigang na Baboy", price: 150, cost: 55, appeal: 1.05 },
  { id: "lumpia", name: "Lumpiang Shanghai", price: 85, cost: 28, appeal: 0.95 },
  { id: "inasal", name: "Chicken Inasal", price: 140, cost: 50, appeal: 1.1 },
  { id: "sisig", name: "Sizzling Sisig", price: 160, cost: 58, appeal: 1.15 },
  { id: "lechon", name: "Lechon Kawali", price: 180, cost: 68, appeal: 1.18 },
  { id: "halohalo", name: "Halo-Halo", price: 90, cost: 30, appeal: 1.1 },
  { id: "milktea", name: "Milk Tea", price: 110, cost: 30, appeal: 1.08 },
  { id: "burger", name: "Smash Burger", price: 150, cost: 55, appeal: 1.05 },
  { id: "karekare", name: "Kare-Kare", price: 210, cost: 85, appeal: 1.15 },
  { id: "bulalo", name: "Bulalo", price: 230, cost: 95, appeal: 1.15 },
  { id: "belly", name: "Cebu Lechon Belly", price: 260, cost: 110, appeal: 1.28 },
  { id: "steak", name: "Ribeye Steak", price: 450, cost: 210, appeal: 1.3 },
];

export const STARTER_DISHES: ReadonlyArray<DishId> = ["adobo", "silog", "pancit"];
export const MAX_MENU_SIZE = 8;

const BY_ID = new Map<string, Dish>(DISHES.map((d) => [d.id, d]));
export function getDish(id: DishId): Dish {
  const d = BY_ID.get(id);
  if (!d) throw new Error(`Unknown dish id: ${id}`);
  return d;
}

export type IngredientTier = "budget" | "standard" | "premium";
export const INGREDIENT_TIERS: Readonly<Record<IngredientTier, { readonly name: string; readonly costFactor: number; readonly quality: number }>> = {
  budget: { name: "Budget", costFactor: 0.8, quality: 0.25 },
  standard: { name: "Standard", costFactor: 1, quality: 0.55 },
  premium: { name: "Premium", costFactor: 1.35, quality: 0.9 },
};

export const LOCAL_MARKETING = [
  { name: "None", dailyCost: 0, demandBoost: 0, awarenessGain: 0 },
  { name: "Flyers", dailyCost: 1000, demandBoost: 0.06, awarenessGain: 0.0006 },
  { name: "Social", dailyCost: 3000, demandBoost: 0.14, awarenessGain: 0.0014 },
  { name: "Billboard", dailyCost: 8000, demandBoost: 0.25, awarenessGain: 0.003 },
] as const;
export type MarketingLevel = 0 | 1 | 2 | 3;
