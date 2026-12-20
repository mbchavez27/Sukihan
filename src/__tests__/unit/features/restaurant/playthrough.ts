import { CITIES } from "@/features/game-data";
import { seededRng } from "@/lib/rng";
import {
  SHOP_TABS, addHosting, chefClassCost, restChef, trainChef, autoHandle, autoPrep, bookInspector, buy, planRequests, rollForecast, settleRequests, claimGoals, claimTrophies, closeDay, createGame, currentGoal, dailyWages, franchiseCost, franchiseStatus,
  openFranchise, planDay, shopItems, topProblem, trainFranchisees, trainingCost, type GameState, type ItemKey, type ShopItem,
} from "@/features/restaurant";

const GOAL_ITEMS: Readonly<Record<string, (items: ShopItem[]) => ItemKey | undefined>> = {
  "hire-server": () => "server",
  "add-table": () => "table",
  "first-decor": (items) => items.find((i) => i.tab === "decor")?.key,
  carinderia: () => "space",
  restaurant: () => "space",
  "six-dishes": (items) => items.find((i) => i.tab === "menu")?.key,
};

export interface BotRun {
  readonly state: GameState;
  readonly actOneDay?: number;
  readonly spoonDays: number[];
  readonly allCitiesDay?: number;
  readonly lowestCash: number;
}

/**
 * A bot that plays like a sensible player: fix the problem the game points at (saving up if needed),
 * work on the current goal, buy the cheapest useful thing, then chase spoons and open franchises.
 * Used to check the whole game is winnable and paced.
 */
export function playBot(days: number, seed = 7, handleRate = 0.75): BotRun {
  const s = createGame("Bot Kainan");
  const rng = seededRng(seed);
  let lowestCash = s.cash;
  let actOneDay: number | undefined, allCitiesDay: number | undefined;
  const spoonDays: number[] = [];
  for (let d = 0; d < days; d++) {
    const items = () => SHOP_TABS.flatMap((t) => shopItems(s, t)).filter((i) => i.status === "available" && i.price > 0).sort((a, b) => a.price - b.price);
    const reserve = () => 1500 + dailyWages(s) * 2;
    const tryBuy = (key: ItemKey | undefined) => {
      const item = items().find((i) => i.key === key);
      return !!item && s.cash - item.price > reserve() && buy(s, item.key).ok;
    };
    const problem = topProblem(s, s.history.at(-1));
    const goal = currentGoal(s);
    if (problem?.fix.kind === "shop") tryBuy(problem.fix.item ?? items().find((i) => problem.fix.kind === "shop" && i.tab === problem.fix.tab)?.key);
    if (problem?.fix.kind === "map" && s.cash > trainingCost(s) + reserve()) trainFranchisees(s);
    if (problem?.fix.kind === "spoons") bookInspector(s);
    if (goal) tryBuy(GOAL_ITEMS[goal.id]?.(items()));
    if (s.cash > 30_000 || !problem) tryBuy(items().find((i) => i.tab !== "staff")?.key);
    if (s.cash > 60_000) tryBuy(items()[0]?.key);
    // Expand once the flagship is in good shape, keeping a cushion for spoon upgrades.
    const next = CITIES.filter((c) => franchiseStatus(s, c.id) === "available").sort((a, b) => franchiseCost(s, a.id) - franchiseCost(s, b.id))[0];
    if (next && s.rating >= 4 && (!s.franchises.length || s.brandHappiness >= 3.6) && s.cash > franchiseCost(s, next.id) + 80_000) openFranchise(s, next.id);
    if (s.franchises.length && s.brandHappiness < 3.7 && s.cash > trainingCost(s) + 50_000) trainFranchisees(s);

    // Rest whoever is worn out; send someone to class when there's spare cash.
    for (const c of s.chefs) if (!c.off && c.energy < 0.35) restChef(s, c.id);
    const student = s.chefs.find((c) => !c.off && c.skill < 3 && c.energy > 0.6);
    if (student && s.cash > chefClassCost(student) + 40_000) trainChef(s, student.id);
    const spoonsBefore = s.spoons;
    const day = planDay(s, rng, autoPrep(s));
    const requests = planRequests(s, day, rng);
    const parties = Math.round(day.served / 2.4), byYou = Math.round(parties * handleRate);
    const hosting = { seatedByYou: byYou, seatedByStaff: parties - byYou, clearedByYou: Math.round(byYou * 0.8), orderedByYou: byYou, servedByYou: Math.round(byYou * 0.9) };
    closeDay(s, day, 0, addHosting(settleRequests(s, day, requests, autoHandle(requests, handleRate, rng)), hosting, day));
    rollForecast(s, rng);
    claimGoals(s);
    claimTrophies(s, CITIES.length);
    if (s.spoons > spoonsBefore) spoonDays.push(s.day);
    lowestCash = Math.min(lowestCash, s.cash);
    if (actOneDay === undefined && !currentGoal(s)) actOneDay = s.day;
    if (allCitiesDay === undefined && s.franchises.length >= CITIES.length) allCitiesDay = s.day;
  }
  return { state: s, actOneDay, spoonDays, allCitiesDay, lowestCash };
}
