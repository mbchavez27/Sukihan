import { seededRng } from "@/lib/rng";
import { SHOP_TABS, buy, claimGoals, closeDay, createGame, currentGoal, dailyWages, planDay, shopItems, topProblem, type GameState, type ItemKey, type ShopItem } from "@/features/restaurant";

const GOAL_ITEMS: Readonly<Record<string, (items: ShopItem[]) => ItemKey | undefined>> = {
  "hire-server": () => "server",
  "add-table": () => "table",
  "first-decor": (items) => items.find((i) => i.tab === "decor")?.key,
  carinderia: () => "space",
  restaurant: () => "space",
  "six-dishes": (items) => items.find((i) => i.tab === "menu")?.key,
};

/**
 * A bot that plays like a sensible new player: fix the problem the game points at (saving up if needed),
 * then work on the current goal, then buy the cheapest dish, decor or table. Checks the game is winnable and paced.
 */
export function playBot(days: number, seed = 7): { state: GameState; actOneDay?: number; lowestCash: number } {
  const s = createGame("Bot Kainan");
  const rng = seededRng(seed);
  let lowestCash = s.cash;
  let actOneDay: number | undefined;
  for (let d = 0; d < days; d++) {
    const items = () => SHOP_TABS.flatMap((t) => shopItems(s, t)).filter((i) => i.status === "available" && i.price > 0).sort((a, b) => a.price - b.price);
    const reserve = () => 1500 + dailyWages(s) * 2;
    const tryBuy = (key: ItemKey | undefined) => {
      const item = items().find((i) => i.key === key);
      return !!item && s.cash - item.price > reserve() && buy(s, item.key).ok;
    };
    const problem = topProblem(s, s.history.at(-1));
    const goal = currentGoal(s);
    if (problem?.item) tryBuy(problem.item);
    else if (problem) tryBuy(items().find((i) => i.tab === problem.tab)?.key);
    if (goal) tryBuy(GOAL_ITEMS[goal.id]?.(items()));
    if (s.cash > 30_000 || !problem) tryBuy(items().find((i) => i.tab !== "staff")?.key);
    if (s.cash > 60_000) tryBuy(items()[0]?.key);
    closeDay(s, planDay(s, rng));
    claimGoals(s);
    lowestCash = Math.min(lowestCash, s.cash);
    if (actOneDay === undefined && !currentGoal(s)) actOneDay = s.day;
  }
  return { state: s, actOneDay, lowestCash };
}
