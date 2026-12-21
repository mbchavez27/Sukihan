import { syncChefs } from "./chefs.domain";
import { DISHES, getDish, isDishId, type DishId } from "@/features/game-data";
import { peso } from "@/lib/format";
import { addNews, type GameState } from "../state/game-state";
import { DECOR, getDecor, isDecorId, type DecorId } from "./decor";
import { MEALS_PER_SERVER, MEALS_PER_STOVE, SEATS_PER_TABLE, SEAT_TURNS, WAGES, dishProfit } from "./restaurant.domain";
import { UPGRADES, hasUpgrade, isUpgradeId, type UpgradeId } from "./upgrades.domain";
import { LAST_STAGE, STAGES, stageOf, type StageLevel } from "./stages";
import { roomForTable, settleFloor, tablesThatFit } from "./floor.domain";

export const SHOP_TABS = ["tables", "kitchen", "staff", "menu", "decor"] as const;
export type ShopTab = (typeof SHOP_TABS)[number];
export const isShopTab = (v: string): v is ShopTab => (SHOP_TABS as ReadonlyArray<string>).includes(v);

export type ItemKey = "table" | "space" | "stove" | "gear" | "premium" | "server" | "cleaner" | "chef" | "sommelier" | `dish:${DishId}` | `decor:${DecorId}` | `up:${UpgradeId}`;

export type ItemStatus = "available" | "owned" | "maxed" | "locked";

/** One card in the shop, already worded for the player. */
export interface ShopItem {
  readonly key: ItemKey;
  readonly tab: ShopTab;
  readonly name: string;
  /** What it does, in plain words. */
  readonly effect: string;
  readonly price: number;
  readonly dailyCost: number;
  readonly status: ItemStatus;
  /** Why it can't be bought yet, e.g. "Needs a Carinderia". */
  readonly lockedReason?: string;
  /** "3 / 8" style count for repeatable items. */
  readonly count?: string;
  /** Repeatable staff can be let go. */
  readonly canLetGo?: boolean;
}

export type CommandResult = { readonly ok: true; readonly message?: string } | { readonly ok: false; readonly reason: string };

const GEAR = [
  { name: "Better pans", price: 5000 },
  { name: "Rice cooker & grill", price: 15_000 },
  { name: "Pro kitchen set", price: 40_000 },
] as const;
const HEAD_CHEF_PRICE = 20_000;
const PREMIUM_PRICE = 30_000;
const SOMMELIER_PRICE = 25_000;
const SERVER_PRICE = 4000;
const CLEANER_PRICE = 3000;

const needsStage = (stage: StageLevel) => `Needs a ${stageOf(stage).name}`;
export const tablePrice = (s: GameState) => Math.round((2500 * 1.22 ** (s.tables - 2)) / 100) * 100;
export const stovePrice = (s: GameState) => Math.round((6000 * 1.4 ** (s.stoves - 1)) / 100) * 100;
export const maxServers = (s: GameState) => Math.ceil(s.tables / 2) + 1;
/** Each cleaner keeps up with about 40 customers, so bigger places allow more. */
export const maxCleaners = (s: GameState) => 2 + s.stage * 2;

function tableItems(s: GameState): ShopItem[] {
  const next = s.stage < LAST_STAGE ? STAGES[(s.stage + 1) as StageLevel] : undefined;
  const room = roomForTable(s);
  return [
    { key: "table", tab: "tables", name: "Add a table", effect: `+${SEATS_PER_TABLE} seats, about +${SEATS_PER_TABLE * SEAT_TURNS} customers a day`, price: tablePrice(s), dailyCost: 0,
      status: room ? "available" : "maxed", count: `${s.tables} tables`,
      lockedReason: room ? undefined : next ? `No room. Tap Ayos to rearrange, or move to a ${next.name}` : "No room left. Tap Ayos to rearrange and fit more" },
    next
      ? { key: "space", tab: "tables", name: `Move to a ${next.name}`, effect: `Room for about ${tablesThatFit((s.stage + 1) as StageLevel)} tables and ${next.maxStoves} stoves. Rent ${peso(next.rent)}/day`, price: next.moveCost, dailyCost: 0, status: "available" }
      : { key: "space", tab: "tables", name: "Biggest place in town", effect: "You've moved into the biggest restaurant. Nice.", price: 0, dailyCost: 0, status: "owned" },
  ];
}

function kitchenItems(s: GameState): ShopItem[] {
  const st = stageOf(s.stage);
  const gear = GEAR[s.gearLevel];
  return [
    { key: "stove", tab: "kitchen", name: "Extra stove + helper cook", effect: `+${MEALS_PER_STOVE} meals a day`, price: stovePrice(s), dailyCost: WAGES.helperCook,
      status: s.stoves >= st.maxStoves ? "maxed" : "available", count: `${s.stoves} / ${st.maxStoves}`, lockedReason: s.stoves >= st.maxStoves && s.stage < LAST_STAGE ? "Full. Move somewhere bigger for more stoves" : undefined },
    gear
      ? { key: "gear", tab: "kitchen", name: gear.name, effect: "Tastier food, and the kitchen works 15% faster", price: gear.price, dailyCost: 0, status: "available", count: `Lv ${s.gearLevel} / ${GEAR.length}` }
      : { key: "gear", tab: "kitchen", name: "Kitchen fully equipped", effect: "Best gear in the business.", price: 0, dailyCost: 0, status: "owned" },
    { key: "premium", tab: "kitchen", name: "Premium ingredients", effect: "Much tastier food. Each plate costs 25% more to make", price: PREMIUM_PRICE, dailyCost: 0,
      status: s.premiumIngredients ? "owned" : s.stage < 2 ? "locked" : "available", lockedReason: s.stage < 2 ? needsStage(2) : undefined },
  ];
}

function staffItems(s: GameState): ShopItem[] {
  return [
    { key: "server", tab: "staff", name: "Hire a server", effect: `Serves +${MEALS_PER_SERVER} customers a day, faster service`, price: SERVER_PRICE, dailyCost: WAGES.server,
      status: s.servers >= maxServers(s) ? "maxed" : "available", count: `${s.servers} / ${maxServers(s)}`, canLetGo: s.servers > 0, lockedReason: s.servers >= maxServers(s) ? "Add tables first; there's no one left to serve" : undefined },
    { key: "cleaner", tab: "staff", name: "Hire a cleaner", effect: "Keeps the place clean for about 40 customers a day", price: CLEANER_PRICE, dailyCost: WAGES.cleaner,
      status: s.cleaners >= maxCleaners(s) ? "maxed" : "available", count: `${s.cleaners} / ${maxCleaners(s)}`, canLetGo: s.cleaners > 0 },
    { key: "chef", tab: "staff", name: "Hire a head chef", effect: "Much tastier food", price: HEAD_CHEF_PRICE, dailyCost: WAGES.headChef,
      status: s.headChef ? "owned" : s.stage < 1 ? "locked" : "available", lockedReason: s.stage < 1 ? needsStage(1) : undefined },
    { key: "sommelier", tab: "staff", name: "Hire a sommelier", effect: "Fancy drinks advice. Better service", price: SOMMELIER_PRICE, dailyCost: WAGES.sommelier,
      status: s.sommelier ? "owned" : s.stage < 2 ? "locked" : "available", lockedReason: s.stage < 2 ? needsStage(2) : undefined },
  ];
}

function menuItems(s: GameState): ShopItem[] {
  return DISHES.map((d): ShopItem => {
    const owned = s.dishes.includes(d.id);
    // The signature steak is a Golden Spoon reward: it appears after the second spoon.
    const spoonLocked = !!d.spoonOnly && s.spoons < 2;
    const stageLocked = s.stage < d.minStage;
    const profit = `${peso(dishProfit(s, d.id))} profit a plate`;
    return { key: `dish:${d.id}`, tab: "menu", name: d.name, effect: owned ? `On the menu · ${peso(d.price)}, ${profit}` : `Sells for ${peso(d.price)}, ${profit} · +${d.fame} fame`,
      price: d.recipeCost, dailyCost: 0, status: owned ? "owned" : spoonLocked || stageLocked ? "locked" : "available",
      lockedReason: spoonLocked ? "Needs 2 Golden Spoons" : stageLocked ? needsStage(d.minStage as StageLevel) : undefined };
  }).filter((i) => !(i.key === "dish:steak" && s.spoons < 1));
}

function decorItems(s: GameState): ShopItem[] {
  return DECOR.map((d): ShopItem => ({
    key: `decor:${d.id}`, tab: "decor", name: d.name, effect: `${d.blurb} +${d.points} cozy${d.fame ? `, +${d.fame} fame` : ""}`, price: d.price, dailyCost: 0,
    status: s.decor.includes(d.id) ? "owned" : s.stage < d.minStage ? "locked" : "available", lockedReason: s.stage < d.minStage ? needsStage(d.minStage) : undefined,
  }));
}

function upgradeItems(s: GameState, tab: ShopTab): ShopItem[] {
  return UPGRADES.filter((u) => u.tab === tab).map((u) => ({
    key: `up:${u.id}` as const, tab, name: u.name, effect: u.effect, price: u.price, dailyCost: u.dailyCost,
    status: hasUpgrade(s, u.id) ? "owned" : s.stage < u.minStage ? "locked" : "available",
    lockedReason: s.stage < u.minStage ? needsStage(u.minStage) : undefined,
  }));
}

export function shopItems(s: GameState, tab: ShopTab): ShopItem[] {
  switch (tab) {
    case "tables": return [...tableItems(s), ...upgradeItems(s, tab)];
    case "kitchen": return [...kitchenItems(s), ...upgradeItems(s, tab)];
    case "staff": return [...upgradeItems(s, tab), ...staffItems(s)];
    case "menu": return menuItems(s);
    case "decor": return [...upgradeItems(s, tab), ...decorItems(s)];
  }
}

export const findItem = (s: GameState, key: ItemKey): ShopItem | undefined =>
  SHOP_TABS.flatMap((t) => shopItems(s, t)).find((i) => i.key === key);

export function isItemKey(v: string): v is ItemKey {
  if (["table", "space", "stove", "gear", "premium", "server", "cleaner", "chef", "sommelier"].includes(v)) return true;
  const [kind, id] = v.split(":");
  return (kind === "dish" && !!id && isDishId(id)) || (kind === "decor" && !!id && isDecorId(id)) || (kind === "up" && !!id && isUpgradeId(id));
}

/** Buys one shop item. Every rule about whether it's allowed lives here, not in the UI. */
export function buy(s: GameState, key: ItemKey): CommandResult {
  return purchase(s, key, (item) => item.price);
}

/** The price of a shop item after a discount, rounded to the nearest ₱10. */
export const discounted = (price: number, off: number): number => Math.round((price * (1 - off)) / 10) * 10;

/** Buys one item at a discount (a daily Suki deal). Same rules as the full-price shop. */
export function buyAtDiscount(s: GameState, key: ItemKey, off: number): CommandResult {
  return purchase(s, key, (item) => discounted(item.price, off));
}

function purchase(s: GameState, key: ItemKey, priceOf: (item: ShopItem) => number): CommandResult {
  const item = findItem(s, key);
  if (!item) return { ok: false, reason: "That item isn't sold here." };
  if (item.status !== "available") return { ok: false, reason: item.lockedReason ?? "You already have that." };
  const price = priceOf(item);
  if (s.cash < price) return { ok: false, reason: `Not enough money. You need ${peso(price - s.cash)} more.` };
  s.cash -= price;
  apply(s, key);
  // New tables, stoves and floor decor get a spot on the floor plan right away.
  settleFloor(s);
  return { ok: true, message: `${item.name}: done!` };
}

function apply(s: GameState, key: ItemKey): void {
  switch (key) {
    case "table": s.tables += 1; return;
    case "space": s.stage = (s.stage + 1) as StageLevel; addNews(s, `You moved into a ${stageOf(s.stage).name}!`, "good"); return;
    case "stove": s.stoves += 1; syncChefs(s); addNews(s, `${s.chefs.at(-1)?.name ?? "A new chef"} joined the kitchen.`, "good"); return;
    case "gear": s.gearLevel += 1; return;
    case "server": s.servers += 1; return;
    case "cleaner": s.cleaners += 1; return;
    case "chef": s.headChef = true; addNews(s, "A head chef joined your kitchen.", "good"); return;
    case "premium": s.premiumIngredients = true; return;
    case "sommelier": s.sommelier = true; addNews(s, "A sommelier joined your team. Fancy!", "good"); return;
  }
  const [kind, id] = key.split(":");
  if (kind === "dish" && id && isDishId(id)) {
    s.dishes = [...s.dishes, id];
    s.fame += getDish(id).fame;
    addNews(s, `New on the menu: ${getDish(id).name}!`, "good");
  } else if (kind === "decor" && id && isDecorId(id)) {
    s.decor = [...s.decor, id];
    s.fame += getDecor(id).fame;
  } else if (kind === "up" && id && isUpgradeId(id)) {
    s.upgrades = [...s.upgrades, id];
    if (id === "karaoke") s.fame += 12;
    if (id === "host") addNews(s, "A receptionist now greets guests at the door.", "good");
    if (id === "guard") addNews(s, "A security guard now watches the door. Magandang araw, sir!", "good");
  }
}

export function letGo(s: GameState, role: "server" | "cleaner"): CommandResult {
  const field = role === "server" ? "servers" : "cleaners";
  if (s[field] <= 0) return { ok: false, reason: "Nobody to let go." };
  s[field] -= 1;
  return { ok: true, message: `Let one ${role} go.` };
}
