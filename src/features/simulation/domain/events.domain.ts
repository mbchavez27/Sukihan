import { CITIES, DISHES, FORMATS, TYPHOON_NAMES, getCity, type IslandGroup } from "@/features/game-data";
import { clamp, peso } from "@/lib/format";
import { between, pickOne, pickWeighted, type Rng } from "@/lib/rng";
import { hasTech, type Branch, type GameState } from "../state/game-state";
import { branchCountByCity, branchLabel, newBranch, openingCost, ownedBranches } from "./branch.domain";
import { isTyphoonSeason } from "./calendar.domain";
import { companyValuation } from "./finance.domain";
import { addNews } from "./news.domain";

export interface ChoiceOption {
  readonly label: string;
  readonly apply: (s: GameState, rng: Rng) => void;
}
/** A decision the player must make before time moves on. Text is plain, never HTML. */
export interface Choice {
  readonly title: string;
  readonly body: string;
  readonly options: ReadonlyArray<ChoiceOption>;
}

const DAILY_EVENT_CHANCE = 0.13;
const decline: ChoiceOption = { label: "Decline", apply: () => {} };

const bump = (s: GameState, city: Branch["city"], by: number) => { s.awareness[city] = clamp((s.awareness[city] ?? 0) + by, 0, 1); };
const nudgeRating = (b: Branch, by: number) => { b.rating = clamp(b.rating + by, 0, 5); };
const averageMorale = (s: GameState) => { const o = ownedBranches(s); return o.length ? o.reduce((a, b) => a + b.morale, 0) / o.length : 1; };
const lockedDishes = (s: GameState) => DISHES.filter((d) => !s.unlockedDishes.includes(d.id) && d.id !== "steak");

type EventFn = (s: GameState, rng: Rng) => Choice | undefined;

const critic: EventFn = (s, rng) => {
  const b = pickOne(rng, ownedBranches(s)), sat = b.yesterday?.satisfaction ?? 3, name = branchLabel(s, b);
  if (sat >= 4) { nudgeRating(b, 0.35); bump(s, b.city, 0.05); addNews(s, `A food critic raved about ${name}! Rating and buzz up.`, "good"); }
  else if (sat < 3) { nudgeRating(b, -0.3); addNews(s, `A food critic panned ${name}. Ouch.`, "bad"); }
  else addNews(s, `A food critic called ${name} "solid, not special."`);
  return undefined;
};
const inspector: EventFn = (s, rng) => {
  const b = pickOne(rng, ownedBranches(s));
  if (b.cleanliness < 0.45) {
    const fine = Math.round(15_000 * FORMATS[b.format].priceMultiplier);
    s.cash -= fine; nudgeRating(b, -0.25);
    addNews(s, `Health inspector fined ${branchLabel(s, b)} ${peso(fine)} for poor sanitation. Hire cleaners!`, "bad");
  } else addNews(s, `${branchLabel(s, b)} passed a surprise health inspection.`);
  return undefined;
};
const poached: EventFn = (s) => {
  const b = ownedBranches(s).find((x) => x.cooks > 1);
  if (b) { b.cooks -= 1; addNews(s, `A rival poached a cook from ${branchLabel(s, b)}.`, "bad"); }
  return undefined;
};
const viral: EventFn = (s, rng) => {
  const b = pickOne(rng, s.branches); bump(s, b.city, 0.12);
  addNews(s, `A TikTok of your food went viral in ${getCity(b.city).name}! Awareness up.`, "good");
  return undefined;
};
const fiesta: EventFn = (s, rng) => {
  const b = pickOne(rng, s.branches);
  s.modifiers.push({ kind: "demand", city: b.city, factor: 1.4, untilDay: s.day + 3 });
  addNews(s, `Fiesta in ${getCity(b.city).name}! Demand +40% for 3 days.`, "good");
  return undefined;
};
const supplierSpike: EventFn = (s) => {
  s.modifiers.push({ kind: "food", factor: 1.2, untilDay: s.day + 7 });
  addNews(s, "Supplier prices spiked: food costs +20% for a week.", "bad");
  return undefined;
};
export const typhoon: EventFn = (s, rng) => {
  const group = pickWeighted<IslandGroup>(rng, [[0.45, "Luzon"], [0.35, "Visayas"], [0.2, "Mindanao"]]) ?? "Luzon";
  s.modifiers.push({ kind: "demand", group, factor: 0.35, untilDay: s.day + 2 });
  let text = `Typhoon ${pickOne(rng, TYPHOON_NAMES)} hits ${group}. Demand drops for 3 days.`;
  const hit = ownedBranches(s).filter((b) => getCity(b.city).group === group);
  if (hit.length) {
    const b = pickOne(rng, hit), cost = Math.round(20_000 * FORMATS[b.format].priceMultiplier);
    s.cash -= cost; text += ` ${branchLabel(s, b)} needs ${peso(cost)} in repairs.`;
  }
  addNews(s, text, "bad");
  return undefined;
};

const influencer: EventFn = (s, rng) => {
  const b = pickOne(rng, ownedBranches(s)), name = branchLabel(s, b);
  return {
    title: "Vlogger visit", body: `A food vlogger with 2M followers wants a free feast at ${name} in exchange for a review.`,
    options: [{ label: "Host them (₱8,000)", apply: (st, r) => {
      st.cash -= 8000;
      if (r() < 0.7) { bump(st, b.city, 0.1); addNews(st, `The vlog was a hit! Awareness up in ${getCity(b.city).name}.`, "good"); }
      else { nudgeRating(b, -0.15); addNews(st, "The vlogger called your food mid. Rating dipped.", "bad"); }
    } }, decline],
  };
};
const landlord: EventFn = (s, rng) => {
  const b = pickOne(rng, ownedBranches(s)), name = branchLabel(s, b);
  return {
    title: "Rent increase", body: `The landlord of ${name} wants to raise rent by 15%.`,
    options: [
      { label: "Accept", apply: (st) => { b.rentFactor *= 1.15; addNews(st, `Rent raised at ${name}.`); } },
      { label: "Negotiate (50/50)", apply: (st, r) => {
        if (r() < 0.5) addNews(st, "You talked the landlord down. Rent unchanged.", "good");
        else { b.rentFactor *= 1.25; addNews(st, `Negotiation failed: rent +25% at ${name}.`, "bad"); }
      } }],
  };
};
const competitor: EventFn = (s, rng) => {
  const b = pickOne(rng, ownedBranches(s)), id = b.city, name = getCity(id).name;
  return {
    title: "New competitor", body: `A big chain just opened right next to ${branchLabel(s, b)}.`,
    options: [
      { label: "Counter-promo (₱30,000)", apply: (st) => { st.cash -= 30_000; st.competitionBonus[id] = (st.competitionBonus[id] ?? 0) + 0.03; bump(st, id, 0.05); addNews(st, `Your promo held the line in ${name}.`, "good"); } },
      { label: "Ignore it", apply: (st) => { st.competitionBonus[id] = (st.competitionBonus[id] ?? 0) + 0.08; addNews(st, `Competition got tougher in ${name}.`, "bad"); } }],
  };
};
const investor: EventFn = (s) => {
  const v = companyValuation(s), offer = Math.round((v * 0.12) / 1e4) * 1e4;
  return {
    title: "Investor offer", body: `A venture fund values your company at ${peso(v)} and offers ${peso(offer)} for 10% equity. Your stake: ${Math.round(s.equity * 100)}%.`,
    options: [{ label: "Take the money", apply: (st) => { st.cash += offer; st.equity -= 0.1; addNews(st, `Raised ${peso(offer)} from investors.`, "good"); } },
      { label: "Stay independent", apply: () => {} }],
  };
};
const recipe: EventFn = (s, rng) => {
  const d = pickOne(rng, lockedDishes(s));
  return {
    title: "Kitchen idea", body: `Your head cook perfected a ${d.name} recipe. Pay ₱20,000 to develop it?`,
    options: [{ label: "Develop it", apply: (st) => { st.cash -= 20_000; st.unlockedDishes.push(d.id); addNews(st, `${d.name} added to your recipe book.`, "good"); } },
      { label: "Not now", apply: () => {} }],
  };
};
const strike: EventFn = (s) => {
  const staff = ownedBranches(s).reduce((a, b) => a + b.cooks + b.servers + b.cleaners, 0), cost = staff * 1500;
  return {
    title: "Strike threat", body: "Staff across your chain are exhausted and threaten to walk out.",
    options: [
      { label: `Pay bonuses (${peso(cost)})`, apply: (st) => { st.cash -= cost; for (const b of ownedBranches(st)) b.morale = clamp(b.morale + 0.25, 0, 1); addNews(st, "Bonuses paid. Morale recovered.", "good"); } },
      { label: "Refuse", apply: (st, r) => {
        for (const b of ownedBranches(st)) b.morale = clamp(b.morale - 0.1, 0, 1);
        for (let i = 0; i < 2; i++) { const b = pickOne(r, ownedBranches(st)); if (b.cooks > 1) b.cooks -= 1; }
        addNews(st, "Some staff walked out.", "bad");
      } }],
  };
};
const catering: EventFn = (_s, rng) => {
  const pay = Math.round(between(rng, 150_000, 400_000) / 1e4) * 1e4;
  return {
    title: "Celebrity wedding", body: `A celebrity couple wants you to cater their wedding for ${peso(pay)}. Your staff will be stretched.`,
    options: [{ label: "Take the gig", apply: (st) => { st.cash += pay; for (const b of ownedBranches(st)) b.morale = clamp(b.morale - 0.1, 0, 1); addNews(st, `Catered the wedding of the year: +${peso(pay)}.`, "good"); } }, decline],
  };
};
const mallDeal: EventFn = (_s, rng) => {
  const city = pickOne(rng, CITIES.filter((c) => c.population > 300)), cost = Math.round(openingCost("kiosk", city.id) * 0.5);
  return {
    title: "Mall deal", body: `A new mall in ${city.name} offers you a kiosk spot at half price: ${peso(cost)}.`,
    options: [{ label: "Open it", apply: (st) => {
      if (st.cash < cost) { addNews(st, "Not enough cash for the mall deal.", "bad"); return; }
      st.cash -= cost; st.branches.push(newBranch(st, city.id, "kiosk", false)); addNews(st, `Opened a Mall Kiosk in ${city.name}.`, "good");
    } }, { label: "Pass", apply: () => {} }],
  };
};

/** Maybe triggers one random event. News events apply at once; choices are returned for the player. */
export function rollEvent(s: GameState, rng: Rng): Choice | undefined {
  if (!s.branches.length || rng() > DAILY_EVENT_CHANCE) return undefined;
  const hasOwned = ownedBranches(s).length > 0;
  const table: Array<readonly [number, EventFn]> = [[2, viral], [1.5, fiesta], [1.5, supplierSpike], [isTyphoonSeason(s.day) ? 3 : 0.5, typhoon]];
  if (hasOwned) table.push([3, critic], [3, inspector], [2, poached], [2, influencer], [1.5, landlord], [1.5, competitor]);
  if (companyValuation(s) > 8e6 && s.equity > 0.55) table.push([0.8, investor]);
  if (lockedDishes(s).length) table.push([1, recipe]);
  if (hasOwned && averageMorale(s) < 0.45) table.push([3, strike]);
  if (ownedBranches(s).some((b) => b.format === "diner" || b.format === "fine")) table.push([1, catering]);
  if (hasTech(s, "kiosk")) table.push([0.7, mallDeal]);
  return pickWeighted(rng, table)?.(s, rng);
}

export const citiesWithBranches = (s: GameState): number => Object.keys(branchCountByCity(s)).length;
export const islandGroupsWithBranches = (s: GameState): number => new Set(s.branches.map((b) => getCity(b.city).group)).size;
