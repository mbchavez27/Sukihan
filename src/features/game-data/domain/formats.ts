import type { TechId } from "./tech";

export type FormatId = "eatery" | "kiosk" | "diner" | "cloud" | "fine";

export interface StaffCounts {
  readonly cooks: number;
  readonly servers: number;
  readonly cleaners: number;
}

interface FormatBase {
  readonly id: FormatId;
  readonly name: string;
  readonly short: string;
  readonly color: string;
  readonly buildCost: number;
  /** Multiplier applied to dish prices and costs. */
  readonly priceMultiplier: number;
  /** Share of a city's diners this format can attract. */
  readonly demandShare: number;
  readonly baseRent: number;
  readonly startingStaff: StaffCounts;
  readonly requires?: TechId;
  readonly cookSpeed: number;
  readonly serverSpeed: number;
  readonly blurb: string;
}

/** Sit-down formats are limited by seats; counter formats by order throughput. */
export type Format =
  | (FormatBase & { readonly layout: "seated"; readonly seats: number; readonly seatsPerLevel: number; readonly turnsPerDay: number })
  | (FormatBase & { readonly layout: "counter"; readonly ordersPerDay: number; readonly deliveryOnly: boolean });

export const FORMATS: Readonly<Record<FormatId, Format>> = {
  eatery: { id: "eatery", name: "Carinderia", short: "Ca", color: "#ffc93c", layout: "seated", buildCost: 300_000, seats: 16, seatsPerLevel: 8, turnsPerDay: 4, priceMultiplier: 1, demandShare: 1, baseRent: 1000, startingStaff: { cooks: 2, servers: 1, cleaners: 1 }, cookSpeed: 1, serverSpeed: 1, blurb: "Cheap, cheerful, everywhere. Your roots." },
  kiosk: { id: "kiosk", name: "Mall Kiosk", short: "Ki", color: "#ff9f6b", layout: "counter", ordersPerDay: 110, deliveryOnly: false, buildCost: 250_000, priceMultiplier: 0.85, demandShare: 0.85, baseRent: 1800, startingStaff: { cooks: 1, servers: 1, cleaners: 1 }, requires: "kiosk", cookSpeed: 1, serverSpeed: 1, blurb: "Takeout counter. High volume, low price." },
  diner: { id: "diner", name: "Casual Diner", short: "Di", color: "#38d6c0", layout: "seated", buildCost: 1_200_000, seats: 40, seatsPerLevel: 12, turnsPerDay: 3, priceMultiplier: 1.7, demandShare: 0.7, baseRent: 4000, startingStaff: { cooks: 3, servers: 3, cleaners: 2 }, requires: "diner", cookSpeed: 1, serverSpeed: 1, blurb: "Family dining. The workhorse of a chain." },
  cloud: { id: "cloud", name: "Cloud Kitchen", short: "Cl", color: "#9fb7ff", layout: "counter", ordersPerDay: 160, deliveryOnly: true, buildCost: 700_000, priceMultiplier: 1.2, demandShare: 0.75, baseRent: 1800, startingStaff: { cooks: 3, servers: 0, cleaners: 1 }, requires: "cloud", cookSpeed: 1, serverSpeed: 1, blurb: "Delivery only. No seats, no servers, 18% app fee." },
  fine: { id: "fine", name: "Fine Dining", short: "Fi", color: "#ff6b9a", layout: "seated", buildCost: 5_000_000, seats: 28, seatsPerLevel: 6, turnsPerDay: 1.5, priceMultiplier: 4, demandShare: 0.12, baseRent: 10_000, startingStaff: { cooks: 4, servers: 3, cleaners: 2 }, requires: "fine", cookSpeed: 0.5, serverSpeed: 0.5, blurb: "Big plates, big prices. Thrives in rich cities. Wants premium ingredients." },
};

export const FORMAT_IDS: ReadonlyArray<FormatId> = ["eatery", "kiosk", "diner", "cloud", "fine"];

export const isDeliveryOnly = (f: Format): boolean => f.layout === "counter" && f.deliveryOnly;
