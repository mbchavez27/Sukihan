import { currentGoal, shopItems, type GameState, type ItemKey, type ShopTab } from "@/features/restaurant";

export interface CoachTarget { readonly tab: ShopTab; readonly item?: ItemKey }

const cheapest = (s: GameState, tab: ShopTab): ItemKey | undefined =>
  shopItems(s, tab).filter((i) => i.status === "available").sort((a, b) => a.price - b.price)[0]?.key;

/** For goals you complete by buying something, which shop item the pointer should guide to. */
export function coachTarget(s: GameState): CoachTarget | undefined {
  switch (currentGoal(s)?.id) {
    case "hire-server": return { tab: "staff", item: "server" };
    case "add-table": return { tab: "tables", item: "table" };
    case "first-decor": return { tab: "decor", item: cheapest(s, "decor") };
    case "carinderia":
    case "restaurant": return { tab: "tables", item: "space" };
    case "six-dishes": return { tab: "menu", item: cheapest(s, "menu") };
    default: return undefined;
  }
}
