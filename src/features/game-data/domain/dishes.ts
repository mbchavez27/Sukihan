export type DishId =
  | "adobo" | "silog" | "pancit" | "sinigang" | "lumpia" | "inasal" | "sisig" | "lechon"
  | "halohalo" | "milktea" | "burger" | "karekare" | "bulalo" | "belly" | "steak";

export interface Dish {
  readonly id: DishId;
  readonly name: string;
  /** Menu price per plate. */
  readonly price: number;
  /** Ingredient cost per plate. */
  readonly cost: number;
  /** How much diners like it; 1.0 is an ordinary home-style plate. */
  readonly appeal: number;
  /** One-time price to learn the recipe. 0 for the starters. */
  readonly recipeCost: number;
  /** One-time fame boost when it joins the menu. */
  readonly fame: number;
  /** Smallest place that can cook it (0 stall … 3 big restaurant). */
  readonly minStage: number;
  /** Reserved for the Golden Spoon track; not sold in Act 1. */
  readonly spoonOnly?: boolean;
}

export const DISHES: ReadonlyArray<Dish> = [
  { id: "adobo", name: "Chicken Adobo", price: 120, cost: 42, appeal: 1.0, recipeCost: 0, fame: 0, minStage: 0 },
  { id: "silog", name: "Tapsilog", price: 110, cost: 40, appeal: 1.0, recipeCost: 0, fame: 0, minStage: 0 },
  { id: "pancit", name: "Pancit Canton", price: 95, cost: 30, appeal: 0.9, recipeCost: 0, fame: 0, minStage: 0 },
  { id: "lumpia", name: "Lumpiang Shanghai", price: 85, cost: 28, appeal: 1.0, recipeCost: 1500, fame: 6, minStage: 0 },
  { id: "sinigang", name: "Sinigang na Baboy", price: 150, cost: 55, appeal: 1.05, recipeCost: 2500, fame: 8, minStage: 0 },
  { id: "halohalo", name: "Halo-Halo", price: 90, cost: 30, appeal: 1.1, recipeCost: 3000, fame: 10, minStage: 0 },
  { id: "inasal", name: "Chicken Inasal", price: 140, cost: 50, appeal: 1.1, recipeCost: 5000, fame: 12, minStage: 1 },
  { id: "milktea", name: "Milk Tea", price: 110, cost: 30, appeal: 1.08, recipeCost: 4000, fame: 10, minStage: 1 },
  { id: "sisig", name: "Sizzling Sisig", price: 160, cost: 58, appeal: 1.15, recipeCost: 7000, fame: 15, minStage: 1 },
  { id: "lechon", name: "Lechon Kawali", price: 180, cost: 68, appeal: 1.18, recipeCost: 10_000, fame: 18, minStage: 1 },
  { id: "burger", name: "Smash Burger", price: 150, cost: 55, appeal: 1.05, recipeCost: 8000, fame: 12, minStage: 2 },
  { id: "karekare", name: "Kare-Kare", price: 210, cost: 85, appeal: 1.15, recipeCost: 15_000, fame: 22, minStage: 2 },
  { id: "bulalo", name: "Bulalo", price: 230, cost: 95, appeal: 1.15, recipeCost: 18_000, fame: 22, minStage: 2 },
  { id: "belly", name: "Cebu Lechon Belly", price: 260, cost: 110, appeal: 1.28, recipeCost: 30_000, fame: 35, minStage: 3 },
  { id: "steak", name: "Ribeye Steak", price: 450, cost: 210, appeal: 1.3, recipeCost: 60_000, fame: 40, minStage: 3, spoonOnly: true },
];

export const STARTER_DISHES: ReadonlyArray<DishId> = ["adobo", "silog", "pancit"];

const BY_ID = new Map<string, Dish>(DISHES.map((d) => [d.id, d]));
export function getDish(id: DishId): Dish {
  const d = BY_ID.get(id);
  if (!d) throw new Error(`Unknown dish id: ${id}`);
  return d;
}
export const isDishId = (v: string): v is DishId => BY_ID.has(v);
