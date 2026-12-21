import { DEAL_DISCOUNT } from "@/config/constants";
import { seededRng } from "@/lib/rng";
import type { GameState } from "../state/game-state";
import { SHOP_TABS, buyAtDiscount, discounted, shopItems, type CommandResult, type ItemKey, type ShopItem } from "./shop.domain";

/** How many cards the Suki deals offer each evening. */
export const DEALS_PER_DAY = 3;

/** One Suki deal: a shop item at a lower price, for tonight only. */
export interface Deal {
  readonly item: ShopItem;
  readonly price: number;
}

/** Only the little things go on deal: upgrades, decorations and new dishes. Rooms, stoves and staff stay in the shop. */
const isDealKey = (key: ItemKey): boolean => key.startsWith("up:") || key.startsWith("decor:") || key.startsWith("dish:");

function seedOf(s: GameState): number {
  let h = s.day * 7919;
  for (const c of s.brand) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
  return h;
}

/**
 * Tonight's three deals. The same day and restaurant always get the same cards, so a reload can't reroll them.
 * Cheaper items come first so the pick is easy to read.
 */
export function dailyDeals(s: GameState): Deal[] {
  const pool = SHOP_TABS.flatMap((t) => shopItems(s, t)).filter((i) => i.status === "available" && isDealKey(i.key));
  const rng = seededRng(seedOf(s));
  const picked: ShopItem[] = [];
  const left = [...pool];
  while (picked.length < DEALS_PER_DAY && left.length) {
    const [item] = left.splice(Math.floor(rng() * left.length), 1);
    if (item) picked.push(item);
  }
  return picked.sort((a, b) => a.price - b.price).map((item) => ({ item, price: discounted(item.price, DEAL_DISCOUNT) }));
}

/** True when at least one deal is worth showing tonight: the player can pay for it. */
export const hasAffordableDeal = (s: GameState): boolean => dailyDeals(s).some((d) => d.price <= s.cash);

/** Takes one of tonight's deals. Anything that isn't on tonight's list is refused. */
export function takeDeal(s: GameState, key: ItemKey): CommandResult {
  if (!dailyDeals(s).some((d) => d.item.key === key)) return { ok: false, reason: "That deal isn't on tonight's list." };
  return buyAtDiscount(s, key, DEAL_DISCOUNT);
}
