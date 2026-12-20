import { getDish, type DishId } from "@/features/game-data";

export interface MenuStats {
  readonly averagePrice: number;
  readonly averageCost: number;
  /** Dish appeal times a variety bonus: more dishes draw more diners. */
  readonly appeal: number;
  /** Kitchen slowdown factor: more than 4 dishes cost some speed. */
  readonly kitchenLoad: number;
  readonly size: number;
}

export function menuStats(menu: ReadonlyArray<DishId>): MenuStats {
  const dishes = menu.map(getDish);
  const n = Math.max(1, dishes.length);
  const avg = (pick: (d: (typeof dishes)[number]) => number) => dishes.reduce((sum, d) => sum + pick(d), 0) / n;
  const variety = 0.55 + 0.6 * (1 - Math.exp(-n / 3));
  return {
    averagePrice: avg((d) => d.price),
    averageCost: avg((d) => d.cost),
    appeal: avg((d) => d.appeal) * variety,
    kitchenLoad: n > 4 ? 1 - 0.025 * (n - 4) : 1,
    size: dishes.length,
  };
}

/** How customers judge the price: above 1 is a bargain, below 1 drives them away. */
export function priceFit(plate: number, idealPlate: number): number {
  const ratio = plate / idealPlate;
  return ratio <= 1 ? 1 + (1 - ratio) * 0.4 : Math.max(0.08, 1 - (ratio - 1) * 1.3);
}

export type ValueVerdict = "bargain" | "fair" | "pricey" | "too expensive";
export function valueVerdict(plate: number, idealPlate: number): ValueVerdict {
  const r = plate / idealPlate;
  if (r < 0.85) return "bargain";
  if (r < 1.05) return "fair";
  if (r < 1.3) return "pricey";
  return "too expensive";
}
