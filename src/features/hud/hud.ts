import {
  buy, currentGoal, isItemKey, isShopTab, letGo, stageOf,
  type CommandResult, type GameState, type ItemKey, type NewsItem, type Problem, type ShopTab, type Speed,
} from "@/features/restaurant";
import { peso, signedPeso } from "@/lib/format";
import { Dialog } from "./components/dialog";
import { esc, icon, stars } from "./components/html";
import { goalsPanel, newsPanel, shopPanel } from "./panels";

type Command = (s: GameState) => CommandResult | void;

export interface HudHost {
  readonly state: () => GameState | undefined;
  /** Runs a player command against the game, then refreshes the HUD and the restaurant. */
  readonly run: (command: Command) => void;
  readonly setSpeed: (speed: Speed) => void;
  readonly requestNewGame: () => void;
  readonly onDialogChange: (open: boolean) => void;
}

/** Exactly one sheet is open at a time; the shop remembers its tab and what to highlight. */
type Sheet =
  | { readonly kind: "none" }
  | { readonly kind: "shop"; readonly tab: ShopTab; readonly highlight?: ItemKey }
  | { readonly kind: "goals" }
  | { readonly kind: "news" };

const SPEED_BUTTONS: ReadonlyArray<readonly [Speed, "pause" | "play" | "fast", string]> = [[0, "pause", "Pause"], [1, "play", "Play"], [3, "fast", "Fast"]];

/** The simple paper HUD: three numbers, a goal, a Shop button and the day clock. */
export class Hud {
  readonly dialog: Dialog;
  readonly bubble: HTMLButtonElement;
  private sheet: Sheet = { kind: "none" };
  private problem?: Problem;
  private interacting = false;
  private lastNews?: NewsItem;
  private readonly el: Record<"brand" | "stars" | "place" | "goal" | "fame" | "cash" | "today" | "clock" | "speeds" | "panel" | "toasts" | "chika", HTMLElement>;

  constructor(root: HTMLElement, private readonly host: HudHost) {
    root.innerHTML = skeleton();
    const q = (sel: string) => { const n = root.querySelector<HTMLElement>(sel); if (!n) throw new Error(`HUD element missing: ${sel}`); return n; };
    this.el = { brand: q("#hud-brand"), stars: q("#hud-stars"), place: q("#hud-place"), goal: q("#hud-goal"), fame: q("#hud-fame"), cash: q("#hud-cash"), today: q("#hud-today"), clock: q("#hud-clock-arc"), speeds: q("#hud-speeds"), panel: q("#hud-panel"), toasts: q("#hud-toasts"), chika: q("#hud-chika") };
    this.dialog = new Dialog(root, (open) => host.onDialogChange(open));
    this.bubble = document.createElement("button");
    this.bubble.className = "problem-bubble";
    this.bubble.addEventListener("click", () => { if (this.problem) this.openShop(this.problem.tab, this.problem.item); });
    root.addEventListener("click", (e) => this.handleClick(e));
    this.el.panel.addEventListener("pointerdown", () => { this.interacting = true; });
    addEventListener("pointerup", () => { this.interacting = false; });
    addEventListener("pointercancel", () => { this.interacting = false; });
    addEventListener("keydown", (e) => { if (e.key === "Escape" && !this.dialog.isOpen) this.setSheet({ kind: "none" }); });
  }

  /** The problem to show in the bubble above the restaurant, or none. */
  setProblem(p: Problem | undefined): void {
    this.problem = p;
    this.bubble.hidden = !p;
    if (p) this.bubble.innerHTML = `<b>${esc(p.title)}</b><span>${esc(p.tip)}</span><em>Tap to fix</em>`;
  }

  openShop(tab: ShopTab, highlight?: ItemKey): void {
    this.setSheet({ kind: "shop", tab, highlight });
    if (highlight) requestAnimationFrame(() => this.el.panel.querySelector(`#item-${highlight.replace(":", "-")}`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
  }

  toast(text: string, tone: "bad" | "good" = "bad"): void {
    const t = document.createElement("div");
    t.className = `toast ${tone}`;
    t.textContent = text;
    this.el.toasts.prepend(t);
    while (this.el.toasts.children.length > 3) this.el.toasts.lastElementChild?.remove();
    setTimeout(() => t.remove(), 3000);
  }

  /** Refreshes numbers and the open sheet. Skips rebuilding the sheet while it's being touched. */
  render(force = false, todayEarned = 0): void {
    const s = this.host.state();
    if (!s) return;
    this.el.brand.textContent = s.brand;
    this.el.stars.innerHTML = `${stars(s.rating)} <b>${s.rating.toFixed(1)}</b>`;
    this.el.place.textContent = `${stageOf(s.stage).name} · Day ${s.day + 1}`;
    this.el.fame.textContent = String(Math.round(s.fame));
    this.el.cash.textContent = peso(s.cash);
    this.el.cash.classList.toggle("bad", s.cash < 0);
    this.el.today.textContent = `${signedPeso(todayEarned)} today`;
    this.renderGoal(s);
    this.renderChika(s);
    this.el.speeds.querySelectorAll<HTMLButtonElement>("[data-speed]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.speed === String(s.speed))));
    if (force || !this.interacting) this.renderSheet(s);
  }

  /** Per-frame: the day clock. */
  frame(dayProgress: number): void {
    this.el.clock.style.strokeDashoffset = String(100 - dayProgress * 100);
  }

  /** Fast path for money arriving during the day, without rebuilding anything else. */
  updateCash(cash: number, todayEarned: number): void {
    this.el.cash.textContent = peso(cash);
    this.el.today.textContent = `${signedPeso(todayEarned)} today`;
  }

  private renderGoal(s: GameState): void {
    const g = currentGoal(s);
    if (!g) {
      this.el.goal.innerHTML = `<span class="goal-label">Act 1 complete!</span><b>Golden Spoons & Franchise are coming next</b>`;
      return;
    }
    const [cur, target] = g.progress(s);
    const f = Math.max(0, Math.min(1, cur / target));
    this.el.goal.innerHTML = `<span class="goal-label">Goal</span><b>${esc(g.title)}</b><span class="goal-fill"><i style="width:${Math.round(f * 100)}%"></i></span><span class="goal-reward">+${peso(g.reward)}</span>`;
  }

  private renderChika(s: GameState): void {
    const latest = s.news[0];
    if (!latest || latest === this.lastNews) return;
    this.lastNews = latest;
    this.el.chika.innerHTML = `<p class="${latest.tone}">${esc(latest.text)}</p>`;
    this.el.chika.classList.remove("pop");
    void this.el.chika.offsetWidth;
    this.el.chika.classList.add("pop");
  }

  private setSheet(sheet: Sheet): void {
    this.sheet = sheet;
    this.render(true);
    if (sheet.kind !== "shop" || !sheet.highlight) this.el.panel.querySelector(".panel-body")?.scrollTo({ top: 0 });
  }

  private renderSheet(s: GameState): void {
    const sh = this.sheet;
    const html = sh.kind === "shop" ? shopPanel(s, sh.tab, sh.highlight) : sh.kind === "goals" ? goalsPanel(s) : sh.kind === "news" ? newsPanel(s) : "";
    const scroll = this.el.panel.querySelector(".panel-body")?.scrollTop ?? 0;
    this.el.panel.innerHTML = html;
    this.el.panel.hidden = html === "";
    this.el.panel.querySelector(".panel-body")?.scrollTo({ top: scroll });
    this.el.panel.closest(".hud")?.classList.toggle("sheet-open", html !== "");
    for (const b of this.el.panel.ownerDocument.querySelectorAll<HTMLButtonElement>("[data-action=sheet]")) {
      b.setAttribute("aria-pressed", String(sh.kind === b.dataset.sheet));
    }
  }

  private handleClick(e: MouseEvent): void {
    const target = (e.target as HTMLElement).closest<HTMLElement>("[data-action]");
    if (!target || (target as HTMLButtonElement).disabled) return;
    const d = target.dataset;
    switch (d.action) {
      case "sheet": {
        const want = d.sheet;
        if (this.sheet.kind === want) return this.setSheet({ kind: "none" });
        if (want === "shop") return this.openShop(this.problem?.tab ?? "tables");
        if (want === "goals" || want === "news") return this.setSheet({ kind: want });
        return;
      }
      case "close-panel": return this.setSheet({ kind: "none" });
      case "shop-tab": { const t = d.tab; if (t && isShopTab(t)) this.setSheet({ kind: "shop", tab: t }); return; }
      case "buy": {
        const key = d.item;
        if (key && isItemKey(key)) this.host.run((s) => buy(s, key));
        return;
      }
      case "let-go": {
        const role = d.role;
        if (role === "server" || role === "cleaner") this.host.run((s) => letGo(s, role));
        return;
      }
      case "speed": {
        const sp = Number(d.speed);
        if (sp === 0 || sp === 1 || sp === 3) this.host.setSpeed(sp);
        return;
      }
      case "new-game": return this.host.requestNewGame();
    }
  }
}

function skeleton(): string {
  const speeds = SPEED_BUTTONS.map(([sp, ic, label]) => `<button data-action="speed" data-speed="${sp}" aria-label="${label}">${icon(ic)}</button>`).join("");
  return `
  <div class="hud-top">
    <div class="hud-card brand-card"><b id="hud-brand"></b><div id="hud-stars" class="stars-row"></div><small id="hud-place"></small></div>
    <div class="hud-card goal-card" id="hud-goal" aria-live="polite"></div>
    <div class="hud-card fame-card" title="Fame: how many people know you">${icon("fame")}<b id="hud-fame"></b><small>fame</small></div>
  </div>
  <div class="chika" id="hud-chika" aria-live="polite"></div>
  <div class="hud-toasts" id="hud-toasts" aria-live="assertive"></div>
  <div class="hud-panel" id="hud-panel" hidden></div>
  <div class="hud-bottom">
    <div class="hb-money"><b id="hud-cash"></b><small id="hud-today"></small></div>
    <nav class="hb-actions" aria-label="Main">
      <button class="small-action" data-action="sheet" data-sheet="goals">${icon("goals")}<span>Goals</span></button>
      <button class="shop-btn" data-action="sheet" data-sheet="shop">${icon("shop")}<span>Shop</span></button>
      <button class="small-action" data-action="sheet" data-sheet="news">${icon("news")}<span>Chika</span></button>
    </nav>
    <div class="hb-time"><svg class="clock" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.9" pathLength="100" class="clock-bg"/><circle id="hud-clock-arc" cx="18" cy="18" r="15.9" pathLength="100" class="clock-arc"/></svg>
      <div class="speeds" id="hud-speeds">${speeds}</div></div>
  </div>`;
}
