import type { StageLevel } from "./stages";

/**
 * Small, affordable things to buy between the big upgrades. Each one changes how service plays,
 * so there's always something worth saving for.
 */
export type UpgradeId = "bench" | "tv" | "qr" | "pressure" | "bell" | "karaoke" | "host" | "guard" | "unli";
export type UpgradeTab = "tables" | "kitchen" | "staff" | "decor";

export interface Upgrade {
  readonly id: UpgradeId;
  readonly tab: UpgradeTab;
  readonly name: string;
  readonly effect: string;
  readonly price: number;
  readonly dailyCost: number;
  readonly minStage: StageLevel;
}

export const UPGRADES: ReadonlyArray<Upgrade> = [
  { id: "host", tab: "staff", name: "Hire a receptionist", effect: "Seats waiting groups for you when you're busy. You're still faster", price: 3500, dailyCost: 450, minStage: 0 },
  { id: "guard", tab: "staff", name: "Hire a security guard", effect: "Stands at the door. Nobody leaves without paying the bill", price: 8000, dailyCost: 550, minStage: 2 },
  { id: "bench", tab: "tables", name: "Waiting bench", effect: "Groups in line stay patient 30% longer", price: 1800, dailyCost: 0, minStage: 0 },
  { id: "qr", tab: "tables", name: "GCash QR stand", effect: "Easy pay: bills are 4% bigger", price: 2500, dailyCost: 0, minStage: 0 },
  { id: "bell", tab: "kitchen", name: "Bell at the window", effect: "Ding! Servers carry plates out sooner", price: 2200, dailyCost: 0, minStage: 0 },
  { id: "unli", tab: "kitchen", name: "Unli rice station", effect: "All the rice you can eat: food tastes better (+4%), rice costs ₱200 a day", price: 4500, dailyCost: 200, minStage: 1 },
  { id: "pressure", tab: "kitchen", name: "Pressure cooker", effect: "Orders cook 25% faster", price: 7500, dailyCost: 0, minStage: 1 },
  { id: "tv", tab: "tables", name: "TV with teleserye", effect: "Groups in line stay patient 30% longer (stacks with the bench)", price: 6500, dailyCost: 0, minStage: 1 },
  { id: "karaoke", tab: "decor", name: "Karaoke machine", effect: "Evening crowds sing and stay happy. +3 cozy, +12 fame", price: 15_000, dailyCost: 0, minStage: 1 },
];

const BY_ID = new Map(UPGRADES.map((u) => [u.id, u]));
export const getUpgrade = (id: UpgradeId): Upgrade => {
  const u = BY_ID.get(id);
  if (!u) throw new Error(`Unknown upgrade: ${id}`);
  return u;
};
export const isUpgradeId = (v: string): v is UpgradeId => BY_ID.has(v as UpgradeId);
export const hasUpgrade = (s: { readonly upgrades: ReadonlyArray<UpgradeId> }, id: UpgradeId): boolean => s.upgrades.includes(id);

/**
 * Who helps on the floor when you don't tap, and how quickly. Nobody does a job unless you've hired
 * for it: a receptionist seats people, servers take orders and carry plates, cleaners (or servers) clear.
 * Numbers are "how many times faster than a lone helper"; 0 means nobody does it.
 */
export interface FloorHelp {
  readonly seat: number;
  readonly order: number;
  readonly serve: number;
  readonly clear: number;
  /** Patience multiplier for groups in line. */
  readonly patience: number;
  /** Cooking time multiplier. */
  readonly cook: number;
  /** A guard at the door: groups tired of waiting for the bill still pay before leaving. */
  readonly guard: boolean;
  /** An unli rice station: eating guests now and then call for more rice. */
  readonly unli: boolean;
}

export function floorHelp(s: { readonly upgrades: ReadonlyArray<UpgradeId>; readonly servers: number; readonly cleaners: number }): FloorHelp {
  const servers = s.servers > 0 ? Math.sqrt(s.servers) : 0;
  return {
    seat: hasUpgrade(s, "host") ? 1 : 0,
    order: servers,
    serve: servers * (hasUpgrade(s, "bell") ? 1.4 : 1),
    clear: s.cleaners > 0 ? Math.sqrt(s.cleaners) * 1.3 : servers * 0.6,
    patience: 1 + (hasUpgrade(s, "bench") ? 0.3 : 0) + (hasUpgrade(s, "tv") ? 0.3 : 0),
    cook: hasUpgrade(s, "pressure") ? 0.75 : 1,
    guard: hasUpgrade(s, "guard"),
    unli: hasUpgrade(s, "unli"),
  };
}
