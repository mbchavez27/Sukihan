import { serviceLines } from "./manager";
import { foodImg } from "@/features/food-art";
import { say } from "@/features/dialogue";
import { isDishId } from "@/features/game-data";
import { CITIES, getCity, marketSize, type CityId } from "@/features/game-data";
import {
  ALL_CITIES, GOALS, MAX_SPOONS, MAX_TRAINING, REGION_UNLOCKS, SHOP_TABS, SPOON_GUIDE, branchRoyalty, currentGoal, franchiseCost, franchiseStatus,
  shopItems, spoonCheck, stageOf, totalRoyalties, trainingCost,
  type DayResult, type GameState, type Inspection, type ItemKey, type Problem, type ShopItem, type ShopTab,
} from "@/features/restaurant";
import { peso, signedPeso } from "@/lib/format";
import { esc, icon, meter, stars } from "./components/html";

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
      case "maxed": return '<span class="pill">Full</span>';
      case "locked": return '<span class="pill">Locked</span>';
      case "available": return `<button class="btn primary" data-action="buy" data-item="${item.key}" ${short > 0 ? "disabled" : ""}>${peso(item.price)}</button>`;
    }
  })();
  const note = item.status === "available" && short > 0 ? `<small class="warn">Need ${peso(short)} more</small>` : item.lockedReason && item.status !== "owned" ? `<small>${esc(item.lockedReason)}</small>` : "";
  const daily = item.dailyCost > 0 && item.status === "available" ? ` · ${signedPeso(-item.dailyCost)}/day` : "";
  const letGo = item.canLetGo ? `<button class="link-btn" data-action="let-go" data-role="${item.key}">Let one go</button>` : "";
  const dish = item.key.startsWith("dish:") ? item.key.slice(5) : undefined;
  const art = dish && isDishId(dish) ? `<span class="item-art">${foodImg(dish, 48)}</span>` : "";
  return `<div class="item ${item.status} ${highlight ? "highlight" : ""}" id="item-${item.key.replace(":", "-")}">
    ${art}<div class="grow"><b>${esc(item.name)}${item.count ? ` <span class="count">${item.count}</span>` : ""}</b><small>${esc(item.effect)}${daily}</small>${note}${letGo}</div>
    ${action}</div>`;
}

export function shopPanel(s: GameState, tab: ShopTab, highlight?: ItemKey): string {
  const tabs = `<div class="tabs" role="tablist">${SHOP_TABS.map((t) => `<button role="tab" aria-selected="${t === tab}" data-action="shop-tab" data-tab="${t}">${icon(t)}<span>${TAB_LABELS[t]}</span></button>`).join("")}</div>`;
  const items = shopItems(s, tab);
  const ordered = [...items.filter((i) => i.status === "available"), ...items.filter((i) => i.status !== "available")];
  return sheet("Shop", tabs + `<div class="items">${ordered.map((i) => itemCard(s, i, i.key === highlight)).join("")}</div>`, `${peso(s.cash)} to spend · ${stageOf(s.stage).name}`);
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

export function newsPanel(s: GameState): string {
  const items = s.news.map((n) => `<div class="news ${n.tone}"><small>Day ${n.day}</small><p>${esc(n.text)}</p></div>`).join("");
  return sheet("Chika", items || '<p class="hint">Nothing yet. Open the stall and see what people say.</p>', "What people are saying");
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
      ${problem ? `<p class="tip ${problem.good ? "good" : ""}"><b>${problem.good ? "Good news:" : "Tip:"}</b> ${esc(problem.tip)}</p>` : `<p class="tip"><b>Nice!</b> ${esc(say("niceDay"))}</p>`}
    </div>`;
}

