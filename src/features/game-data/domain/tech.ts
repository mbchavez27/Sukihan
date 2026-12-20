import type { DishId } from "./dishes";

export type TechId =
  | "recipes1" | "kiosk" | "desserts" | "diner" | "pos" | "western" | "recipes2" | "delivery"
  | "training" | "cloud" | "loyalty" | "recipes3" | "commissary" | "brand" | "automation" | "fine" | "franchise";

export interface Tech {
  readonly id: TechId;
  readonly name: string;
  readonly description: string;
  readonly cost: number;
  readonly days: number;
  readonly requires: ReadonlyArray<TechId>;
  readonly unlocksDishes: ReadonlyArray<DishId>;
}

const t = (id: TechId, name: string, description: string, cost: number, days: number, requires: TechId[] = [], unlocksDishes: DishId[] = []): Tech =>
  ({ id, name, description, cost, days, requires, unlocksDishes });

export const TECHS: ReadonlyArray<Tech> = [
  t("recipes1", "Family Recipes", "Unlock Sinigang and Lumpiang Shanghai.", 40_000, 5, [], ["sinigang", "lumpia"]),
  t("kiosk", "Mall Kiosk Concept", "Unlock the Mall Kiosk format.", 80_000, 6),
  t("desserts", "Dessert Bar", "Unlock Halo-Halo and Milk Tea.", 90_000, 6, [], ["halohalo", "milktea"]),
  t("diner", "Casual Dining Concept", "Unlock the Casual Diner format.", 150_000, 10, ["recipes1"]),
  t("pos", "POS System", "Servers handle 15% more customers.", 120_000, 7),
  t("western", "Western Menu", "Unlock the Smash Burger.", 150_000, 8, [], ["burger"]),
  t("recipes2", "Grill Masters", "Unlock Inasal, Sisig and Lechon Kawali.", 200_000, 10, ["recipes1"], ["inasal", "sisig", "lechon"]),
  t("delivery", "Delivery Apps", "+18% demand from delivery orders, which pay app commission.", 250_000, 10, ["pos"]),
  t("training", "Training Academy", "Staff learn twice as fast; morale up.", 300_000, 12),
  t("cloud", "Cloud Kitchens", "Unlock the delivery-only Cloud Kitchen format.", 400_000, 12, ["delivery"]),
  t("loyalty", "Suki Loyalty App", "+6% demand; brand awareness fades half as fast.", 500_000, 12, ["delivery"]),
  t("recipes3", "Heritage Feasts", "Unlock Kare-Kare, Bulalo and Cebu Lechon Belly.", 600_000, 14, ["recipes2"], ["karekare", "bulalo", "belly"]),
  t("commissary", "Central Commissary", "12% cheaper food cost everywhere.", 800_000, 15, ["recipes2"]),
  t("brand", "Brand Studio", "Unlock national TV campaigns.", 1_000_000, 10, ["loyalty"]),
  t("automation", "Kitchen Automation", "Cooks handle 20% more orders.", 1_500_000, 20, ["commissary"]),
  t("fine", "Haute Cuisine", "Unlock Fine Dining and the Ribeye Steak.", 2_500_000, 20, ["recipes3"], ["steak"]),
  t("franchise", "Franchise Program", "Partners open branches in cities that know you: 20% of build cost up front, 8% of sales.", 3_000_000, 25, ["training"]),
];

const BY_ID = new Map<string, Tech>(TECHS.map((x) => [x.id, x]));
export function getTech(id: TechId): Tech {
  const x = BY_ID.get(id);
  if (!x) throw new Error(`Unknown tech id: ${id}`);
  return x;
}
