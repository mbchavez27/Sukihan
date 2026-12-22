import { serviceLines } from "./manager";
import { foodImg } from "@/features/food-art";
import { say } from "@/features/dialogue";
import { isDishId } from "@/features/game-data";
import { CITIES, getCity, marketSize, type CityId } from "@/features/game-data";
import {
  ALL_CITIES, GOALS, MAX_SPOONS, MAX_TRAINING, REGION_UNLOCKS, SPOON_GUIDE, branchRoyalty, currentGoal, franchiseCost, franchiseStatus,
  franchiseUnlocked, shopItems, spoonCheck, stageOf, totalRoyalties, trainingCost,
  type Deal, type DayResult, type GameState, type Mood, type Inspection, type ItemKey, type Problem, type ShopItem, type ShopTab,
} from "@/features/restaurant";
import { peso, signedPeso } from "@/lib/format";
import { esc, icon, meter, stars } from "./components/html";
import { dishBadges, moodBreakdown, paybackPlates, reachableDishes, type MoodBreakdown } from "./domain/explain";
import { badgeTags } from "./manager";
import { adviceFor, type Advice } from "./domain/advice";

export const TAB_LABELS: Readonly<Record<ShopTab, string>> = { tables: "Tables", kitchen: "Kitchen", staff: "Staff", menu: "Menu", decor: "Decor" };

export const sheet = (title: string, body: string, subtitle = "") => `
  <section class="panel" aria-label="${esc(title)}">
    <header class="panel-head"><div><h2>${esc(title)}</h2>${subtitle ? `<p>${subtitle}</p>` : ""}</div>
      <button class="icon-btn" data-action="close-panel" aria-label="Close">${icon("close")}</button></header>
    <div class="panel-body">${body}</div>
  </section>`;

function itemCard(s: GameState, item: ShopItem, highlight: boolean): string {
  const short = item.price - s.cash;
  const action = (() => {
    switch (item.status) {
      case "owned": return `<span class="pill ok">${item.tab === "menu" ? "On menu" : "Owned"}</span>`;
      // A full room isn't the end: rearranging can squeeze another table in.
      case "maxed": return item.key === "table" ? `<button class="btn" data-action="ayos">${icon("move")}Ayos</button>` : '<span class="pill">Full</span>';
      case "locked": return '<span class="pill">Locked</span>';
      case "available": return `<button class="btn primary" data-action="buy" data-item="${item.key}" ${short > 0 ? "disabled" : ""}>${peso(item.price)}</button>`;
    }
  })();
  const note = item.status === "available" && short > 0 ? `<small class="warn">Need ${peso(short)} more</small>` : item.lockedReason && item.status !== "owned" ? `<small>${esc(item.lockedReason)}</small>` : "";
  const daily = item.dailyCost > 0 && item.status === "available" ? ` · ${signedPeso(-item.dailyCost)}/day` : "";
  const letGo = item.canLetGo ? `<button class="link-btn" data-action="let-go" data-role="${item.key}">Let one go</button>` : "";
  const dish = item.key.startsWith("dish:") ? item.key.slice(5) : undefined;
  const art = dish && isDishId(dish) ? `<span class="item-art">${foodImg(dish, 48)}</span>` : "";
  const badges = dish && isDishId(dish) ? badgeTags(dish, dishBadges(s, reachableDishes(s))) : "";
  const payback = dish && isDishId(dish) && item.status === "available" && item.price > 0 ? `<small>Pays for itself after about ${paybackPlates(s, dish)} plates</small>` : "";
  return `<div class="item ${item.status} ${highlight ? "highlight" : ""}" id="item-${item.key.replace(":", "-")}">
    ${art}<div class="grow"><b>${esc(item.name)}${item.count ? ` <span class="count">${item.count}</span>` : ""}</b><small>${esc(item.effect)}${daily}</small>${badges ? `<span class="badges">${badges}</span>` : ""}${payback}${note}${letGo}</div>
    ${action}</div>`;
}

/** The two hubs on the bottom bar. Kusina holds the food side, Negosyo the business side. */
export type KusinaTab = "menu" | "gear" | "chefs";
export type NegosyoTab = "bili" | "spoons";
/** The third hub: what to aim for and what people say. */
export type ListaTab = "goals" | "chika";
/** The shop tabs that live under Negosyo › Bili, as filter chips. */
export const BILI_TABS = ["tables", "staff", "decor"] as const satisfies ReadonlyArray<ShopTab>;
export type BiliTab = (typeof BILI_TABS)[number];
export const isBiliTab = (t: string): t is BiliTab => (BILI_TABS as ReadonlyArray<string>).includes(t);

/** Which hub a shop tab belongs to, so problem fixes and the coach can open the right place. */
export const hubOf = (tab: ShopTab): "kusina" | "negosyo" => (tab === "menu" || tab === "kitchen" ? "kusina" : "negosyo");

interface HubTab { readonly id: string; readonly label: string; readonly icon: Parameters<typeof icon>[0]; readonly action?: string }

function hubTabs(hub: "kusina" | "negosyo" | "lista", tabs: ReadonlyArray<HubTab>, current: string, coach?: string): string {
  return `<div class="tabs" role="tablist">${tabs.map((t) => `<button role="tab" aria-selected="${t.id === current}" class="${t.id === coach && t.id !== current ? "coach-tab" : ""}"
    data-action="${t.action ?? "hub-tab"}" data-hub="${hub}" data-tab="${t.id}">${icon(t.icon)}<span>${t.label}</span></button>`).join("")}</div>`;
}

/** Puts the hub's tab row at the top of a sheet's body. */
const withTabs = (panel: string, tabs: string): string => panel.replace('<div class="panel-body">', `<div class="panel-body">${tabs}`);

const shopList = (s: GameState, tab: ShopTab, highlight?: ItemKey): string => {
  const items = shopItems(s, tab);
  const ordered = [...items.filter((i) => i.status === "available"), ...items.filter((i) => i.status !== "available")];
  return `<div class="items">${ordered.map((i) => itemCard(s, i, i.key === highlight)).join("")}</div>`;
};

/** Kusina: the menu, kitchen gear, and the chefs once you have them. The menu wears the karton look. */
export function kusinaPanel(s: GameState, tab: KusinaTab, chefs: string, highlight?: ItemKey, coach?: KusinaTab): string {
  const tabs = hubTabs("kusina", [
    { id: "menu", label: "Menu", icon: "menu" },
    { id: "gear", label: "Gear", icon: "kitchen" },
    ...(s.chefs.length ? [{ id: "chefs", label: "Chefs", icon: "chef" } as const] : []),
  ], tab, coach);
  if (tab === "chefs") return withTabs(chefs, tabs);
  const shopTab: ShopTab = tab === "menu" ? "menu" : "kitchen";
  const head = tab === "menu" ? '<div class="karton-head" aria-hidden="true"><b>Ulam ngayon</b><span>Luto na!</span></div>' : "";
  return withTabs(sheet("Kusina", `<div class="${tab === "menu" ? "karton" : ""}">${head}${shopList(s, shopTab, highlight)}</div>`, `${peso(s.cash)} to spend · ${tab === "menu" ? "New dishes for the menu" : "Stoves and gear"}`), tabs);
}

/** Negosyo › Bili: tables, staff and decor, with a sari-sari counter on top. */
function biliBody(s: GameState, bili: BiliTab, highlight?: ItemKey, coach?: BiliTab): string {
  const chips = `<div class="chips bili-chips">${BILI_TABS.map((t) => `<button class="chip ${t === bili ? "on" : ""} ${t === coach && t !== bili ? "coach-tab" : ""}" data-action="bili-tab" data-tab="${t}" aria-pressed="${t === bili}">${TAB_LABELS[t]}</button>`).join("")}</div>`;
  const ayos = `<button class="ayos-open" data-action="ayos">${icon("move")}<b>Ayos</b><span>Arrange tables, stoves and decor</span></button>`;
  return `<div class="sari-sari"><div class="sari-head" aria-hidden="true"><b>Bili na!</b><span>Tindahan ni ${esc(s.brand)}</span></div>${ayos}${chips}${shopList(s, bili, highlight)}</div>`;
}

/** Negosyo: buy things, goals, chika, and the trophy tracks once they open. */
export function negosyoPanel(s: GameState, tab: NegosyoTab, bili: BiliTab, highlight?: ItemKey, coach?: { tab: NegosyoTab; bili?: BiliTab }): string {
  const tracks = franchiseUnlocked(s);
  const tabs = hubTabs("negosyo", [
    { id: "bili", label: "Bili", icon: "shop" },
    ...(tracks ? [{ id: "spoons", label: "Spoons", icon: "spoon" } as const, { id: "mapa", label: "Mapa", icon: "map", action: "open-map" } as const] : []),
  ], tab, coach?.tab);
  switch (tab) {
    case "bili": return withTabs(sheet("Shop", biliBody(s, bili, highlight, coach?.bili), `${peso(s.cash)} to spend · ${stageOf(s.stage).name}`), tabs);
    case "spoons": return withTabs(spoonsPanel(s), tabs);
  }
}

/**
 * The pick-1-of-3 at the end of a day, framed in banig. Each affordable deal is itself the button: the n-th one
 * chooses dialog option n, so the caller lists the affordable deals first, in this order.
 */
export function dealsCard(s: GameState, deals: ReadonlyArray<Deal>): string {
  let option = 0;
  const cards = deals.map((d) => {
    const dish = d.item.key.startsWith("dish:") ? d.item.key.slice(5) : undefined;
    const art = dish && isDishId(dish) ? foodImg(dish, 48) : `<span class="deal-icon">${icon(d.item.tab)}</span>`;
    const short = d.price > s.cash;
    const body = `${art}<b>${esc(d.item.name)}</b><small>${esc(d.item.effect)}</small><span class="deal-price"><s>${peso(d.item.price)}</s> ${peso(d.price)}</span>`;
    return short
      ? `<button class="deal short" disabled aria-label="${esc(d.item.name)}, ${peso(d.price)}. Not enough money">${body}</button>`
      : `<button class="deal" data-option="${option++}" aria-label="Take ${esc(d.item.name)} for ${peso(d.price)}">${body}</button>`;
  }).join("");
  return `<div class="banig"><p class="deals-kicker">Suki deals</p><h2>Pili ka ng isa</h2>
    <p>Your suki supplier has three things at a quarter off, tonight only. Take one, or save your money.</p>
    <div class="deals">${cards}</div></div>`;
}

export function goalsPanel(s: GameState): string {
  const current = currentGoal(s);
  const rows = GOALS.map((g) => {
    const done = s.goalsDone.includes(g.id), now = g === current;
    const [cur, target] = g.progress(s);
    return `<div class="goal-row ${done ? "done" : ""} ${now ? "now" : ""}"><span class="tick" aria-hidden="true">${done ? "✓" : now ? "→" : ""}</span>
      <div class="grow"><b>${esc(g.title)}</b>${now ? meter(Math.min(1, cur / target), "accent") : ""}</div><small>${peso(g.reward)}</small></div>`;
  }).join("");
  const tracks = `<div class="coming"><b>Then, two trophy tracks (play both!)</b>
    <p><b>Golden Spoons ${s.spoons}/${MAX_SPOONS}:</b> make your restaurant the best in the country.<br>
    <b>Franchise ${s.franchises.length}/${ALL_CITIES}:</b> open branches in every city on the Map.<br>
    <b>Win both</b> to become the <em>Pambansang Sukihan</em>.</p></div>`;
  return sheet("Goals", rows + tracks, `Act 1: from stall to restaurant · ${s.goalsDone.length}/${GOALS.length}`);
}

export function listaPanel(s: GameState, tab: ListaTab): string {
  const tabs = hubTabs("lista", [
    { id: "chika", label: "Chika", icon: "news" },
    { id: "goals", label: "Goals", icon: "goals" },
  ], tab);
  return withTabs(tab === "goals" ? goalsPanel(s) : newsPanel(s), tabs);
}

/** Where an advice card's button goes, as data attributes the HUD's click handler reads. */
const fixAttrs = (a: Advice): string => !a.fix ? ""
  : a.fix.kind === "shop" ? `data-fix="shop" data-tab="${a.fix.tab}"${a.fix.item ? ` data-item="${a.fix.item}"` : ""}` : `data-fix="${a.fix.kind}"`;

export function newsPanel(s: GameState): string {
  const tips = adviceFor(s).map((a) => `<div class="advice ${a.good ? "good" : ""}"><b>${esc(a.title)}</b><p>${esc(a.text)}</p>
    ${a.fix ? `<button class="btn small" data-action="advice-fix" ${fixAttrs(a)}>Show me</button>` : ""}</div>`).join("");
  const items = s.news.map((n) => `<div class="news ${n.tone}"><small>Day ${n.day}</small><p>${esc(n.text)}</p></div>`).join("");
  return sheet("Chika", `<h3 class="advice-head">Payo ng kapitbahay</h3><div class="advice-list">${tips}</div>
    <h3 class="advice-head">Usap-usapan</h3>${items || '<p class="hint">Nothing yet. Open the stall and see what people say.</p>'}`, "Tips for today, and what people are saying");
}

const spoonIcons = (n: number) => Array.from({ length: MAX_SPOONS }, (_, i) => `<span class="spoon ${i < n ? "won" : ""}" aria-hidden="true"></span>`).join("");

export function spoonsPanel(s: GameState): string {
  const check = spoonCheck(s);
  const head = `<div class="spoon-row">${spoonIcons(s.spoons)}</div>`;
  if (!check.spoon) return sheet("Golden Spoons", head + '<p class="big-line">Three Golden Spoons. You run the best restaurant in the country.</p>', `${SPOON_GUIDE} guide`);
  const bars = check.bars.map((b) => `<div class="bar-row ${b.value >= b.target ? "met" : ""}"><span>${b.label}</span>
    <span class="bar"><i style="width:${Math.round(Math.min(1, b.value) * 100)}%"></i><em style="left:${Math.round(b.target * 100)}%"></em></span><b>${Math.round(b.value * 100)}%</b></div>`).join("");
  const starsMet = check.stars.value >= check.stars.target;
  const status = s.inspector.status === "booked"
    ? '<p class="booked">The inspector is coming to eat tomorrow. Keep everything running smoothly!</p>'
    : s.day < s.inspector.cooldownUntil
      ? `<p class="hint">The guide can visit again on day ${s.inspector.cooldownUntil + 1}.</p>`
      : `<button class="btn primary big wide" data-action="book-inspector" ${check.ready ? "" : "disabled"}>${check.ready ? "Invite the inspector" : "Not ready yet"}</button>`;
  const todo = check.missing.length ? `<div class="todo"><b>Still to do</b><ul>${check.missing.map((m) => `<li>${esc(m)}</li>`).join("")}</ul></div>` : "";
  return sheet("Golden Spoons", `${head}<p class="hint">Working on Golden Spoon #${check.spoon}. Fill each bar past its line, using yesterday's numbers.</p>
    <div class="bars">${bars}<div class="bar-row ${starsMet ? "met" : ""}"><span>Stars</span><span class="stars-need">${stars(check.stars.value)} need ${check.stars.target.toFixed(1)}</span><b>${check.stars.value.toFixed(1)}</b></div></div>
    ${todo}${status}`, `${SPOON_GUIDE} guide · ${s.spoons}/${MAX_SPOONS}`);
}

export function franchisePanel(s: GameState): string {
  if (!s.franchises.length) {
    return sheet("Franchise", `<p class="big-line">Tap any city on the map to open your first branch.</p>
      <p class="hint">Branches send money home every day. The happier they are, the more they send. Opening too fast makes them slip, and training helps.</p>
      <p class="hint">Luzon is open now. Visayas opens at ${REGION_UNLOCKS.Visayas} branches and Mindanao at ${REGION_UNLOCKS.Mindanao}.</p>`, `0/${ALL_CITIES} cities`);
  }
  const canTrain = s.trainingLevel < MAX_TRAINING;
  return sheet("Franchise", `<div class="stats-row"><div><b>${s.franchises.length}/${ALL_CITIES}</b><span>cities</span></div>
      <div><b>${peso(totalRoyalties(s))}</b><span>per day</span></div><div><b>${s.brandHappiness.toFixed(1)}</b><span>branch stars</span></div></div>
    <div class="item"><div class="grow"><b>Train franchisees <span class="count">Lv ${s.trainingLevel} / ${MAX_TRAINING}</span></b><small>Branches get happier and send more money.</small></div>
      ${canTrain ? `<button class="btn primary" data-action="train" ${s.cash < trainingCost(s) ? "disabled" : ""}>${peso(trainingCost(s))}</button>` : '<span class="pill ok">Max</span>'}</div>
    <p class="hint">Tap a city on the map to open another branch.${s.franchises.length < REGION_UNLOCKS.Mindanao ? ` Next region at ${s.franchises.length < REGION_UNLOCKS.Visayas ? REGION_UNLOCKS.Visayas : REGION_UNLOCKS.Mindanao} branches.` : ""}</p>
    <div class="branch-list">${s.franchises.map((f) => `<button class="chip-btn" data-action="city" data-city="${f.city}">${esc(getCity(f.city).name)}</button>`).join("")}</div>`, "Your branches");
}

export function cityPanel(s: GameState, id: CityId): string {
  const c = getCity(id), status = franchiseStatus(s, id);
  const estimate = branchRoyalty(s, id);
  const facts = `<div class="stats-row"><div><b>${(c.population / 1000).toFixed(2)}M</b><span>${marketSize(c)} market</span></div><div><b>${peso(estimate)}</b><span>per day ${status === "open" ? "" : "(about)"}</span></div><div><b>${c.group}</b><span>region</span></div></div>`;
  const action = status === "open"
    ? '<p class="booked">Your branch is open here.</p>'
    : status === "locked"
      ? '<p class="hint">Franchising opens once you move into a Restaurant.</p>'
      : status === "region-locked"
        ? `<p class="hint">Open ${REGION_UNLOCKS[c.group]} branches to reach ${c.group}. You have ${s.franchises.length}.</p>`
        : `<button class="btn primary big wide" data-action="franchise" data-city="${id}" ${s.cash < franchiseCost(s, id) ? "disabled" : ""}>Open a branch · ${peso(franchiseCost(s, id))}</button>
           ${s.cash < franchiseCost(s, id) ? `<p class="hint warn">You need ${peso(franchiseCost(s, id) - s.cash)} more.</p>` : '<p class="hint">Opening makes branches a little less happy for a while.</p>'}`;
  return sheet(c.name, facts + action, `${status === "open" ? "Your branch" : "City"} · ${CITIES.length} cities in all`);
}

export function inspectionCard(i: Inspection): string {
  return i.passed
    ? `<div class="reveal"><div class="spoon big won" aria-hidden="true"></div><h2>Golden Spoon #${i.spoon}!</h2><p>The inspector from the ${SPOON_GUIDE} guide put down the fork, smiled, and wrote one word: <b>sarap</b>.</p></div>`
    : `<div class="reveal"><div class="spoon big" aria-hidden="true"></div><h2>Not this time</h2><p>The inspector left without a word.</p><p class="tip"><b>Their notes:</b> ${esc(i.reason ?? "Something was off.")}</p><p class="hint">You can invite them again in 3 days.</p></div>`;
}

/** Above this, a part isn't worth nagging about. */
const GOOD_ENOUGH = 0.8;

/** Five bars, one per thing customers care about, labelled with how much of the stars each is worth. */
function moodBars(b: MoodBreakdown): string {
  return `<div class="bars mood-bars">${b.parts.map((p) => `<div class="bar-row ${p.value >= 0.75 ? "met" : ""} ${p === b.weakest && p.value < GOOD_ENOUGH ? "weakest" : ""}"><span>${p.label}<small>${Math.round(p.weight * 100)}%</small></span>
    <span class="bar"><i style="width:${Math.round(p.value * 100)}%"></i></span><b>${Math.round(p.value * 100)}%</b></div>`).join("")}</div>`;
}

/** Why the stars are what they are: the five parts and what to do about the weakest. */
export function moodPanel(s: GameState): string {
  const last = s.history.at(-1);
  if (!last) return sheet("Your stars", '<p class="big-line">After your first day, this shows what customers liked and what to fix.</p>');
  const b = moodBreakdown(last.mood);
  return sheet("Your stars", `<p class="hint">Customers rate five things. Yesterday added up to <b>${b.stars.toFixed(1)} ★</b>, and your stars move a little toward that every day.</p>
    ${moodBars(b)}
    ${b.weakest.value < GOOD_ENOUGH ? `<div class="todo"><b>Fix first: ${esc(b.weakest.label)}</b><p>${esc(b.weakest.fix)}</p>
      <button class="btn primary" data-action="open-shop" data-tab="${b.weakest.shop.tab}" ${b.weakest.shop.item ? `data-item="${b.weakest.shop.item}"` : ""}>Show me</button></div>`
      : '<p class="tip good"><b>Customers are happy all round.</b> Keep it up!</p>'}`,
    `${stars(s.rating)} ${s.rating.toFixed(1)} now`);
}

/** The compact version for the end-of-day card. */
function whyStars(m: Mood): string {
  const b = moodBreakdown(m);
  return `<details class="why-stars"><summary>Why ${b.stars.toFixed(1)} ★ today?</summary>${moodBars(b)}${b.weakest.value < GOOD_ENOUGH ? `<p class="hint"><b>Weakest: ${esc(b.weakest.label)}.</b> ${esc(b.weakest.fix)}</p>` : ""}</details>`;
}

export function summaryCard(r: DayResult, problem: Problem | undefined): string {
  const mishap = r.mishap?.kind === "typhoon" ? `<p class="mishap">Typhoon ${esc(r.mishap.name)} kept most people home.</p>`
    : r.mishap?.kind === "health-fine" ? `<p class="mishap">A health inspector fined you ${peso(r.mishap.fine)} for the mess, and word got around.</p>` : "";
  const starsDelta = r.ratingAfter - r.ratingBefore, fameDelta = r.fameAfter - r.fameBefore;
  const costs = r.ingredients + r.wages + r.rent;
  return `<h2>Day ${r.day} done!</h2>${mishap}
    <div class="summary">
      <div class="big-stat"><b>${r.served}</b><span>customers served${r.lost ? ` · <em class="bad">${r.lost} left</em>` : ""}</span></div>
      <div class="ledger"><span>Sales</span><b class="money">${signedPeso(r.revenue)}</b></div>
      ${r.royalties ? `<div class="ledger"><span>Franchise branches</span><b class="money">${signedPeso(r.royalties)}</b></div>` : ""}
      <div class="ledger"><span>Food, staff & rent</span><b class="bad">${signedPeso(-costs)}</b></div>
      ${serviceLines(r)}
      ${r.mishap?.kind === "health-fine" ? `<div class="ledger"><span>Health fine</span><b class="bad">${signedPeso(-r.mishap.fine)}</b></div>` : ""}
      <div class="ledger total"><span>Profit</span><b class="${r.profit < 0 ? "bad" : "money"}">${signedPeso(r.profit)}</b></div>
      <div class="deltas"><span>${stars(r.ratingAfter)} ${r.ratingAfter.toFixed(1)} <em class="${starsDelta >= 0 ? "money" : "bad"}">${starsDelta >= 0 ? "▲" : "▼"}${Math.abs(starsDelta).toFixed(1)}</em></span>
        <span class="fame-inline">${icon("fame")} ${Math.round(r.fameAfter)} fame <em class="${fameDelta >= 0 ? "money" : "bad"}">${fameDelta >= 0 ? "▲" : "▼"}${Math.abs(Math.round(fameDelta))}</em></span></div>
      ${whyStars(r.mood)}
      ${problem ? `<p class="tip ${problem.good ? "good" : ""}"><b>${problem.good ? "Good news:" : "Tip:"}</b> ${esc(problem.tip)}</p>` : `<p class="tip"><b>Nice!</b> ${esc(say("niceDay"))}</p>`}
    </div>`;
}


/** The brand is whatever a player typed, and can arrive in a save from elsewhere, so it is always escaped. */
export const trophyCard = (t: { readonly title: string; readonly line: string }, brand: string, day: number): string =>
  `<div class="reveal"><div class="trophy" aria-hidden="true"></div><h2>${esc(t.title)}</h2><p>${esc(t.line)}</p><p class="hint">${esc(brand)}, day ${day}.</p></div>`;

export const actOneCard = (brand: string, day: number): string =>
  `<h2>Act 1 complete!</h2><p>${esc(brand)} went from a street stall to a real restaurant in ${day} days. Now chase Golden Spoons and open branches across the country.</p>`;

/** The line names the restaurant, so it is escaped too. */
export const gameOverCard = (s: GameState, title: string, line: string): string =>
  `<div class="reveal game-over"><div class="closed-sign" aria-hidden="true">CLOSED</div><h2>${esc(title)}</h2><p>${esc(line)}</p>
      <div class="ledger"><span>Days open</span><b>${s.day}</b></div>
      <div class="ledger"><span>Customers served</span><b>${s.totals.customers.toLocaleString("en-PH")}</b></div>
      <div class="ledger"><span>Golden Spoons</span><b>${s.spoons}</b></div>
      <div class="ledger"><span>Branches</span><b>${s.franchises.length}</b></div>
      <p class="hint">Every big chef has closed a place or two. Try again?</p></div>`;
