import { getDish, type DishId } from "@/features/game-data";
import { foodImg } from "@/features/food-art";
import { LINES } from "@/features/dialogue";
import {
  MAX_SKILL, PALENGKE_COST, PRICE_LEVELS, REQUEST_INFO, chefClassCost, expectedTomorrow, isTired, menuAverages, platesAvailable, specialBoost, suggestedPlates,
  type Chef, type DayResult, type GameState, type Prep, type ServiceRequest,
} from "@/features/restaurant";
import { peso, signedPeso } from "@/lib/format";
import { esc, icon, meter } from "./components/html";
import { sheet } from "./panels";

/** 10 AM to 10 PM: turns how far into the day we are into a clock time like "12:40 PM". */
export function clockTime(progress: number): string {
  const minutes = 10 * 60 + Math.round((progress * 12 * 60) / 10) * 10;
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

/** A line that stays put for the whole day (sheets redraw often, so random picks would flicker). */
const dayLine = (pool: ReadonlyArray<string>, seed: number): string => pool[seed % pool.length] ?? "";

const skillStars = (c: Chef) => `<span class="chef-skill" aria-label="${c.skill} of ${MAX_SKILL} stars">${"★".repeat(c.skill)}<span class="dim">${"★".repeat(MAX_SKILL - c.skill)}</span></span>`;

function chefStatus(c: Chef): string {
  if (c.off === "rest") return "Day off";
  if (c.off === "train") return "At cooking class";
  return isTired(c) ? '<em class="bad">Exhausted</em>' : c.energy < 0.55 ? "Getting tired" : "Fresh";
}

/** One row per chef: skill, energy, and the two things you can do with them. */
export function chefRows(s: GameState, compact = false): string {
  if (s.chefs.length === 0) return `<p class="hint">Just you on the stove for now. Each new stove comes with a chef.</p>`;
  return `<ul class="chef-list">${s.chefs.map((c) => `
    <li class="chef ${c.off ? "off" : ""} ${isTired(c) ? "tired" : ""}">
      <span class="chef-face" aria-hidden="true">${icon("chef")}</span>
      <div class="chef-info"><b>${esc(c.name)}</b> ${skillStars(c)}<small>${chefStatus(c)}</small>${c.off ? "" : meter(c.energy)}${compact || c.off ? "" : `<q>${esc(dayLine(isTired(c) ? LINES.chefTired : LINES.chefFresh, s.day + c.id))}</q>`}</div>
      <div class="chef-actions">${c.off
        ? `<button class="btn small" data-action="chef-back" data-chef="${c.id}">Call back</button>`
        : `<button class="btn small ${isTired(c) ? "primary" : ""}" data-action="chef-rest" data-chef="${c.id}">Day off</button>
           ${compact || c.skill >= MAX_SKILL ? "" : `<button class="btn small" data-action="chef-train" data-chef="${c.id}" ${s.cash < chefClassCost(c) ? "disabled" : ""}>Class ${peso(chefClassCost(c))}</button>`}`}
      </div>
    </li>`).join("")}</ul>`;
}

/** The Kitchen sheet: your chefs and what to do with them. */
export function kitchenPanel(s: GameState, dayRunning: boolean): string {
  return sheet("Kitchen", `<p class="hint">Busy days tire chefs out, and tired chefs cook slowly and badly, so give them a day off. Cooking class makes them better for good.${dayRunning ? " <b>Changes start tomorrow.</b>" : ""}</p>${chefRows(s)}`,
    "You don't cook. Your chefs do.");
}

/** The morning card: today's special, where to buy, how much to cook, who works. */
export function prepCard(s: GameState, prep: Prep): string {
  const guests = Math.round(expectedTomorrow(s, prep.special, prep.price));
  const weather = s.forecast?.kind === "typhoon"
    ? `<p class="forecast bad"><b>Typhoon ${esc(s.forecast.name)} today.</b> Most people will stay home. Cook less!</p>`
    : `<p class="forecast">Sunny${(s.day + 1) % 7 === 5 || (s.day + 1) % 7 === 6 ? ", and it's the weekend" : ""}. About <b>${guests}</b> hungry people today.</p>`;
  const specials = s.dishes.map((id) => {
    const tired = id === s.lastSpecial && s.specialStreak >= 1;
    return `<button class="dish-chip ${prep.special === id ? "on" : ""}" data-prep="special" data-dish="${id}" aria-pressed="${prep.special === id}">${foodImg(id, 48)}<span>${esc(getDish(id).name)}</span>${tired ? "<small>again?</small>" : ""}</button>`;
  }).join("");
  const price = prep.price ?? s.priceLevel;
  const prices = (Object.keys(PRICE_LEVELS) as Array<keyof typeof PRICE_LEVELS>).map((k) =>
    `<button class="price ${price === k ? "on" : ""}" data-prep="price" data-price="${k}" aria-pressed="${price === k}"><b>${PRICE_LEVELS[k].label}</b><small>${PRICE_LEVELS[k].blurb}</small></button>`).join("");
  const boredom = prep.special && prep.special === s.lastSpecial && s.specialStreak >= 1 && specialBoost(s, prep.special) < 0.06
    ? `<p class="hint bad">Regulars are bored of the ${esc(getDish(prep.special).name)}. Try something new.</p>` : "";
  const market = prep.market ?? "supplier";
  const max = Math.min(platesAvailable(s, market), 999);
  const cost = Math.round(prep.plates * menuAverages(s).cost * (market === "palengke" ? PALENGKE_COST : 1));
  const suggestion = Math.min(suggestedPlates(s, prep.special, prep.price), max);
  return `
    <h2>Good morning! Day ${s.day + 1}</h2><p class="greeting">${esc(dayLine(LINES.morning, s.day))}</p>${weather}
    <h3>Today's special</h3><div class="dish-chips">${specials}</div>${boredom}
    <h3>Prices</h3><div class="prices">${prices}</div>
    <h3>Buy ingredients at</h3>
    <div class="markets">
      <button class="market ${market === "palengke" ? "on" : ""}" data-prep="market" data-market="palengke" aria-pressed="${market === "palengke"}"><b>Palengke</b><small>Fresher & 20% cheaper, but only ${s.marketStock} plates' worth today</small></button>
      <button class="market ${market === "supplier" ? "on" : ""}" data-prep="market" data-market="supplier" aria-pressed="${market === "supplier"}"><b>Supplier</b><small>Delivered, always enough, costs more</small></button>
    </div>
    <h3>Plates to cook</h3>
    <div class="stepper">
      <button class="btn" data-prep="plates" data-step="-10" aria-label="10 fewer plates">−10</button>
      <output aria-live="polite"><b>${prep.plates}</b><small>${peso(cost)}</small></output>
      <button class="btn" data-prep="plates" data-step="10" aria-label="10 more plates">+10</button>
    </div>
    <p class="hint">Too few and you sell out. Too many and it goes to waste. <button class="link" data-prep="suggest">Use my guess (${suggestion})</button></p>
    ${s.chefs.length ? `<h3>Kitchen</h3>${chefRows(s, true)}` : ""}
    <label class="skip"><input type="checkbox" data-prep="auto" ${s.autoPrep ? "checked" : ""}> Prep automatically from now on</label>`;
}

/** Applies one tap on the prep card. Pure: returns the new plan. */
export function updatePrep(s: GameState, prep: Prep, data: DOMStringMap): Prep {
  switch (data.prep) {
    case "special": return s.dishes.includes(data.dish as DishId) ? { ...prep, special: data.dish as DishId } : prep;
    case "market": {
      const market = data.market === "palengke" ? "palengke" : "supplier";
      return { ...prep, market, plates: Math.min(prep.plates, platesAvailable(s, market)) };
    }
    case "price": {
      const p = data.price;
      if (p !== "mura" && p !== "sakto" && p !== "mahal") return prep;
      // Cheaper food brings more people, so the plate guess follows the price.
      return { ...prep, price: p, plates: Math.min(suggestedPlates(s, prep.special, p), platesAvailable(s, prep.market ?? "supplier")) };
    }
    case "plates": return { ...prep, plates: Math.max(0, Math.min(platesAvailable(s, prep.market ?? "supplier"), prep.plates + Number(data.step ?? 0))) };
    case "suggest": return { ...prep, plates: Math.min(suggestedPlates(s, prep.special, prep.price), platesAvailable(s, prep.market ?? "supplier")) };
    default: return prep;
  }
}

/** A tappable bubble for one request, with a ring that drains as time runs out. */
export function requestBubble(r: ServiceRequest): HTMLButtonElement {
  const info = REQUEST_INFO[r.kind];
  const b = document.createElement("button");
  b.className = `req-bubble ${r.kind} ${info.good ? "good" : ""}`;
  b.dataset.request = String(r.id);
  b.innerHTML = `<i class="req-ring" aria-hidden="true"></i><b>${esc(info.title)}</b><span>${esc(info.action)}</span>`;
  b.setAttribute("aria-label", `${info.title} ${info.action}`);
  return b;
}

/** Lines for the day summary about prep and service. */
export function serviceLines(r: DayResult): string {
  const prep = `<div class="ledger"><span>Cooked ${r.prepared} plates${r.market === "palengke" ? " (palengke)" : ""}</span><b>${r.soldOut ? `<em class="bad">sold out, ${r.soldOut} turned away</em>` : r.wasted ? `<em class="bad">${r.wasted} wasted</em>` : "just right"}</b></div>`;
  const sv = r.service;
  if (!sv) return prep;
  const parties = sv.seatedByYou + sv.seatedByStaff;
  const mine = sv.seatedByYou + sv.orderedByYou + sv.servedByYou;
  const host = parties ? `<div class="ledger"><span>Floor: you seated ${sv.seatedByYou}, took ${sv.orderedByYou} orders, served ${sv.servedByYou}, billed ${sv.billedByYou ?? 0} of ${parties} groups${sv.clearedByYou ? `, cleared ${sv.clearedByYou} tables` : ""}</span><b>${mine / (parties * 3) >= 0.5 ? "★ nice" : "staff did most"}</b></div>` : "";
  if (sv.handled + sv.missed === 0) return prep + host;
  const money = sv.tips - sv.comps - sv.repairs - sv.refunds;
  return `${prep}${host}<div class="ledger"><span>Floor: handled ${sv.handled} of ${sv.handled + sv.missed}${sv.walkouts ? ` · ${sv.walkouts} walked out` : ""}${sv.repairs ? " · fire damage" : ""}</span><b class="${money < 0 ? "bad" : "money"}">${signedPeso(money)}</b></div>`;
}
