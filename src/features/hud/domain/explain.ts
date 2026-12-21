import { DISHES, getDish, type DishId } from "@/features/game-data";
import {
  PALENGKE_COST, PRICE_LEVELS, averageBill, capacity, dishProfit, expectedTomorrow, maxServed, menuAverages, moodStars, suggestedPlates,
  type GameState, type ItemKey, type Mood, type Prep, type PriceLevel, type ShopTab,
} from "@/features/restaurant";
import { peso } from "@/lib/format";

/**
 * Plain-words answers to "why?", built from the same numbers the game uses, so the morning card
 * and the stars explain themselves instead of hiding a formula.
 */

export type WhyId = "special" | "price" | "market" | "plates";

const priceOf = (s: GameState, prep: Prep): PriceLevel => prep.price ?? s.priceLevel;
const guests = (s: GameState, prep: Prep, special: DishId | undefined, price = priceOf(s, prep)) => expectedTomorrow(s, special, price);

/** What today's special does for the crowd. */
export function whySpecial(s: GameState, prep: Prep): string {
  if (!prep.special) return "Pick a dish to push on the board. A special brings in a few more people.";
  const extra = Math.round(guests(s, prep, prep.special) - guests(s, prep, undefined));
  const name = getDish(prep.special).name;
  const tired = prep.special === s.lastSpecial && s.specialStreak >= 1;
  return `${name} brings about ${extra > 0 ? `+${extra}` : "no extra"} guest${extra === 1 ? "" : "s"} today, and makes the food feel a bit tastier. ${tired ? "Regulars had it lately, so it pulls less. Switch it up!" : "Running the same special day after day wears it off."}`;
}

/** One line per price level: how many come, what each pays, roughly what that makes. */
export function whyPrice(s: GameState, prep: Prep): string[] {
  const most = maxServed(capacity(s));
  const lines = (Object.keys(PRICE_LEVELS) as PriceLevel[]).map((k) => {
    const n = Math.round(guests(s, prep, prep.special, k));
    const each = Math.round(averageBill(s) * PRICE_LEVELS[k].bill);
    return `${PRICE_LEVELS[k].label}: about ${n} guests at ${peso(each)} each, about ${peso(Math.min(n, most, prep.plates) * each)} in sales`;
  });
  return [...lines, `More guests only help if you can serve them: today that's up to ${most}.`];
}

/** Palengke against supplier, in pesos for today's plates. */
export function whyMarket(s: GameState, prep: Prep): string {
  const cost = menuAverages(s).cost;
  const supplier = Math.round(prep.plates * cost), palengke = Math.round(prep.plates * cost * PALENGKE_COST);
  const short = prep.plates > s.marketStock ? ` It only has ${s.marketStock} plates' worth today, so you can't cook ${prep.plates} from there.` : "";
  return `Palengke: ${peso(palengke)} for ${prep.plates} plates, and fresher food (a little tastier, so better stars). You save ${peso(supplier - palengke)}.${short} Supplier: ${peso(supplier)}, delivered, never runs out.`;
}

/** Why the plate guess is what it is, and what happens either side of it. */
export function whyPlates(s: GameState, prep: Prep): string {
  const want = Math.round(guests(s, prep, prep.special)), most = maxServed(capacity(s));
  return `About ${want} people want to eat today, and you can serve up to ${most}. My guess (${suggestedPlates(s, prep.special, prep.price)}) adds a little extra. Leftover plates go to waste; selling out sends hungry people away, and that hurts your stars more than a long line.`;
}

// ---------- stars ----------

export interface MoodPart {
  readonly id: keyof Mood;
  readonly label: string;
  /** Share of the star rating, from moodStars. */
  readonly weight: number;
  readonly value: number;
  readonly fix: string;
  readonly shop: { readonly tab: ShopTab; readonly item?: ItemKey };
}

const PARTS: ReadonlyArray<Omit<MoodPart, "value">> = [
  { id: "taste", label: "Taste", weight: 0.3, fix: "Better dishes, kitchen gear, palengke ingredients, a good special and a head chef make the food tastier.", shop: { tab: "kitchen", item: "gear" } },
  { id: "service", label: "Service", weight: 0.2, fix: "Hire servers so orders and bills don't wait on you.", shop: { tab: "staff", item: "server" } },
  { id: "cleanliness", label: "Clean", weight: 0.2, fix: "Hire a cleaner. Sticky tables drag stars down fast.", shop: { tab: "staff", item: "cleaner" } },
  { id: "ambience", label: "Cozy", weight: 0.15, fix: "Decor makes the place feel nicer. Bigger places need more of it.", shop: { tab: "decor" } },
  { id: "waiting", label: "Line", weight: 0.15, fix: "More tables keep the line short (use Ayos to fit more), and don't sell out.", shop: { tab: "tables", item: "table" } },
];

export interface MoodBreakdown {
  readonly parts: ReadonlyArray<MoodPart>;
  /** The rating this mood pulls toward. */
  readonly stars: number;
  /** The part costing the most stars. */
  readonly weakest: MoodPart;
}

/** The five things behind the stars, how full each is, and which one costs the most. */
export function moodBreakdown(m: Mood): MoodBreakdown {
  const parts = PARTS.map((p) => ({ ...p, value: m[p.id] }));
  const weakest = parts.reduce((a, b) => (b.weight * (1 - b.value) > a.weight * (1 - a.value) ? b : a));
  return { parts, stars: moodStars(m), weakest };
}

// ---------- dishes ----------

export interface DishBadges {
  /** Earns the most per plate. */
  readonly bestProfit?: DishId;
  /** Diners like it most. */
  readonly favourite?: DishId;
}

/** The standouts among a set of dishes. */
export function dishBadges(s: GameState, among: ReadonlyArray<DishId>): DishBadges {
  if (among.length < 2) return {};
  const best = (score: (id: DishId) => number) => among.reduce((a, b) => (score(b) > score(a) ? b : a));
  return { bestProfit: best((id) => dishProfit(s, id)), favourite: best((id) => getDish(id).appeal) };
}

/** Dishes the player could have on the menu now: already on it, or buyable at this stage. */
export const reachableDishes = (s: GameState): DishId[] =>
  DISHES.filter((d) => s.dishes.includes(d.id) || (d.minStage <= s.stage && !d.spoonOnly)).map((d) => d.id);

/** How many plates a new recipe has to sell to pay for itself. */
export const paybackPlates = (s: GameState, id: DishId): number => Math.ceil(getDish(id).recipeCost / Math.max(1, dishProfit(s, id)));
