import {
  GOALS, SHOP_TABS, currentGoal, shopItems, stageOf,
  type DayResult, type GameState, type ItemKey, type Problem, type ShopItem, type ShopTab,
} from "@/features/restaurant";
import { peso, signedPeso } from "@/lib/format";
import { esc, icon, meter, stars } from "./components/html";

export const TAB_LABELS: Readonly<Record<ShopTab, string>> = { tables: "Tables", kitchen: "Kitchen", staff: "Staff", menu: "Menu", decor: "Decor" };

const sheet = (title: string, body: string, subtitle = "") => `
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
  return `<div class="item ${item.status} ${highlight ? "highlight" : ""}" id="item-${item.key.replace(":", "-")}">
    <div class="grow"><b>${esc(item.name)}${item.count ? ` <span class="count">${item.count}</span>` : ""}</b><small>${esc(item.effect)}${daily}</small>${note}${letGo}</div>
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
  const next = `<div class="coming"><b>Coming next</b><p><b>Golden Spoons:</b> turn your place into the best restaurant in the country.<br><b>Franchise:</b> copy it to cities across the Philippines.</p></div>`;
  return sheet("Goals", rows + next, `Act 1: from stall to restaurant · ${s.goalsDone.length}/${GOALS.length}`);
}

export function newsPanel(s: GameState): string {
  const items = s.news.map((n) => `<div class="news ${n.tone}"><small>Day ${n.day}</small><p>${esc(n.text)}</p></div>`).join("");
  return sheet("Chika", items || '<p class="hint">Nothing yet. Open the stall and see what people say.</p>', "What people are saying");
}

export function summaryCard(r: DayResult, problem: Problem | undefined): string {
  const starsDelta = r.ratingAfter - r.ratingBefore, fameDelta = r.fameAfter - r.fameBefore;
  const costs = r.ingredients + r.wages + r.rent;
  return `<h2>Day ${r.day} done!</h2>
    <div class="summary">
      <div class="big-stat"><b>${r.served}</b><span>customers served${r.lost ? ` · <em class="bad">${r.lost} left</em>` : ""}</span></div>
      <div class="ledger"><span>Sales</span><b class="money">${signedPeso(r.revenue)}</b></div>
      <div class="ledger"><span>Food, staff & rent</span><b class="bad">${signedPeso(-costs)}</b></div>
      <div class="ledger total"><span>Profit</span><b class="${r.profit < 0 ? "bad" : "money"}">${signedPeso(r.profit)}</b></div>
      <div class="deltas"><span>${stars(r.ratingAfter)} ${r.ratingAfter.toFixed(1)} <em class="${starsDelta >= 0 ? "money" : "bad"}">${starsDelta >= 0 ? "▲" : "▼"}${Math.abs(starsDelta).toFixed(1)}</em></span>
        <span class="fame-inline">${icon("fame")} ${Math.round(r.fameAfter)} fame <em class="${fameDelta >= 0 ? "money" : "bad"}">${fameDelta >= 0 ? "▲" : "▼"}${Math.abs(Math.round(fameDelta))}</em></span></div>
      ${problem ? `<p class="tip"><b>Tip:</b> ${esc(problem.tip)}</p>` : '<p class="tip"><b>Nice!</b> Customers were happy today.</p>'}
    </div>`;
}

