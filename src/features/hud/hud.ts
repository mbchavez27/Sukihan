import { BranchDiorama } from "@/features/branch-view";
import type { CityId } from "@/features/game-data";
import {
  borrow, buildHub, closeBranch, formatGameDate, franchiseBranch, hire, letGo, openBranch, repay, runSocialCampaign, runTvCampaign,
  setMarketing, setPriceFactor, setSpeed, setTier, setWageFactor, startResearch, toggleDish, toggleManager, upgradeBranch,
  branchLabel, type Branch, type CommandResult, type GameState, type NewsItem,
} from "@/features/simulation";
import { INFO_VIEWS, isInfoView, type InfoView } from "@/features/world";
import { peso, signedPeso } from "@/lib/format";
import { drawFinanceChart } from "./components/chart";
import { Dialog } from "./components/dialog";
import { esc, icon, stars, type IconName } from "./components/html";
import { parseCity, parseDish, parseFormat, parseGroup, parseId, parseMarketing, parseRole, parseSpeed, parseTech, parseTier, parseUpgrade } from "./domain/action-parsers";
import { TOOL_PANELS, isToolPanel, type HudState, type OpenPanel, type ToolPanel } from "./domain/hud-state";
import { branchPanel, branchesPanel, cityPanel, expandPanel, financePanel, menuPanel, milestonesPanel, newsPanel, priceSummary, researchPanel, wageSummary } from "./panels";

type Command = (s: GameState) => CommandResult | void;

export interface HudHost {
  readonly state: () => GameState | undefined;
  /** Runs a player command against the game, then refreshes the HUD and world. */
  readonly run: (command: Command) => void;
  readonly onSelectionChange: () => void;
  readonly focusCity: (id: CityId) => void;
  readonly requestNewGame: (canCancel: boolean) => void;
  readonly onDialogChange: (open: boolean) => void;
}

const TOOL_LABELS: Readonly<Record<ToolPanel, string>> = { branches: "Branches", expand: "Expand", menu: "Menu", research: "Research", finance: "Finance", milestones: "Goals", news: "Chika" };
const VIEW_LABELS: Readonly<Record<InfoView, string>> = { default: "Your cities", awareness: "Brand awareness", wealth: "Wealth", competition: "Competition", profit: "Branch profit" };
const VIEW_LEGEND: Readonly<Record<InfoView, string>> = { default: "Gold: you operate here", awareness: "Grey → gold: nobody → everybody knows you", wealth: "Blue → green: poorer → richer", competition: "Green → red: easy → crowded", profit: "Red → green: losing → earning" };
const SPEED_LABELS = { 0: "Pause", 1: "Normal speed", 3: "Fast", 8: "Fastest" } as const;

/** The paper-notebook heads-up display: top info strip, floating panel, bottom toolbar and clock. */
export class Hud {
  readonly dialog: Dialog;
  private ui: HudState = { open: { kind: "none" }, infoView: "default" };
  private readonly el: Record<"brand" | "rating" | "chika" | "cash" | "income" | "customers" | "date" | "speeds" | "clock" | "panel" | "views" | "legend" | "toasts" | "tools", HTMLElement>;
  private interacting = false;
  private lastNewsSeen?: NewsItem;
  /** Created on first use and kept alive so its WebGL context survives panel re-renders. */
  private diorama?: BranchDiorama;

  constructor(root: HTMLElement, private readonly host: HudHost) {
    root.innerHTML = skeleton();
    const q = (sel: string) => { const n = root.querySelector<HTMLElement>(sel); if (!n) throw new Error(`HUD element missing: ${sel}`); return n; };
    this.el = { brand: q("#hud-brand"), rating: q("#hud-rating"), chika: q("#hud-chika"), cash: q("#hud-cash"), income: q("#hud-income"), customers: q("#hud-customers"), date: q("#hud-date"), speeds: q("#hud-speeds"), clock: q("#hud-clock-arc"), panel: q("#hud-panel"), views: q("#hud-views"), legend: q("#hud-legend"), toasts: q("#hud-toasts"), tools: q("#hud-tools") };
    this.dialog = new Dialog(root, (open) => host.onDialogChange(open));
    root.addEventListener("click", (e) => this.handleClick(e));
    root.addEventListener("input", (e) => this.handleInput(e));
    this.el.panel.addEventListener("pointerdown", () => { this.interacting = true; });
    addEventListener("pointerup", () => { this.interacting = false; });
    addEventListener("pointercancel", () => { this.interacting = false; });
    addEventListener("keydown", (e) => { if (e.key === "Escape" && !this.dialog.isOpen) this.setOpen({ kind: "none" }); });
  }

  get infoView(): InfoView { return this.ui.infoView; }

  /** The city the world should highlight: the open city, or the open branch's city. */
  highlightedCity(s: GameState): CityId | undefined {
    const o = this.ui.open;
    if (o.kind === "city") return o.city;
    if (o.kind === "branch") return s.branches.find((b) => b.id === o.branchId)?.city;
    return undefined;
  }

  selectCity(id: CityId | undefined): void {
    this.setOpen(id ? { kind: "city", city: id } : { kind: "none" });
  }

  showBranch(id: number): void { this.setOpen({ kind: "branch", branchId: id }); }

  toast(text: string, tone: "bad" | "good" = "bad"): void {
    const t = document.createElement("div");
    t.className = `toast ${tone}`;
    t.textContent = text;
    this.el.toasts.prepend(t);
    while (this.el.toasts.children.length > 3) this.el.toasts.lastElementChild?.remove();
    setTimeout(() => t.remove(), 3200);
  }

  /** Refreshes numbers and the open panel. Skips rebuilding the panel while the player is touching it. */
  render(force = false): void {
    const s = this.host.state();
    if (!s) return;
    this.renderBars(s);
    this.renderChika(s);
    if (force || !this.interacting) this.renderPanel(s);
  }

  /** Per-frame work: the day clock and the animated branch floor. */
  frame(timeMs: number, dayProgress: number): void {
    this.el.clock.style.strokeDashoffset = String(100 - dayProgress * 100);
    this.diorama?.frame(timeMs);
  }

  private setOpen(open: OpenPanel): void {
    this.ui = { ...this.ui, open };
    this.render(true);
    this.el.panel.querySelector(".panel-body")?.scrollTo({ top: 0 });
    this.host.onSelectionChange();
  }

  private renderBars(s: GameState): void {
    const rating = s.branches.length ? s.branches.reduce((a, b) => a + b.rating, 0) / s.branches.length : 0;
    const L = s.lastLedger;
    this.el.brand.textContent = s.brand;
    this.el.rating.innerHTML = `${stars(rating)} <span>${rating.toFixed(1)} · ${s.branches.length} branch${s.branches.length === 1 ? "" : "es"}</span>`;
    this.el.cash.textContent = peso(s.cash);
    this.el.cash.classList.toggle("bad", s.cash < 0);
    this.el.income.textContent = L ? `${signedPeso(L.profit)}/day` : "—";
    this.el.income.className = L && L.profit < 0 ? "bad" : "money";
    this.el.customers.textContent = L ? `${L.customers.toLocaleString()} diners/day` : "Opening day";
    this.el.date.textContent = formatGameDate(s.day);
    this.el.speeds.querySelectorAll<HTMLButtonElement>("[data-speed]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.speed === String(s.speed))));
    this.el.tools.querySelectorAll<HTMLButtonElement>("[data-tool]").forEach((b) => b.setAttribute("aria-pressed", String(this.ui.open.kind === "tool" && this.ui.open.tool === b.dataset.tool)));
    this.el.views.querySelectorAll<HTMLButtonElement>("[data-view]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === this.ui.infoView)));
    this.el.legend.textContent = this.ui.infoView === "default" ? "" : `${VIEW_LABELS[this.ui.infoView]}: ${VIEW_LEGEND[this.ui.infoView]}`;
    this.el.legend.hidden = this.ui.infoView === "default";
  }

  private renderChika(s: GameState): void {
    const latest = s.news[0];
    if (!latest || latest === this.lastNewsSeen) return;
    this.lastNewsSeen = latest;
    this.el.chika.innerHTML = `<span class="bird" aria-hidden="true"></span><p class="${latest.tone}">${esc(latest.text)}</p>`;
    this.el.chika.classList.remove("pop");
    void this.el.chika.offsetWidth;
    this.el.chika.classList.add("pop");
  }

  private renderPanel(s: GameState): void {
    const html = this.panelHtml(s);
    const body = this.el.panel.querySelector(".panel-body");
    const scroll = body?.scrollTop ?? 0;
    this.el.panel.innerHTML = html;
    this.el.panel.hidden = html === "";
    this.el.panel.querySelector(".panel-body")?.scrollTo({ top: scroll });
    const chart = this.el.panel.querySelector<HTMLCanvasElement>("#finance-chart");
    if (chart) drawFinanceChart(chart, s.history);
    this.mountDiorama(s);
  }

  /** Moves the persistent 3D view into the freshly rendered branch panel, or parks it. */
  private mountDiorama(s: GameState): void {
    const slot = this.el.panel.querySelector("#diorama-slot");
    const b = this.openBranch(s);
    if (!slot || !b) { this.diorama?.setActive(false); return; }
    this.diorama ??= new BranchDiorama();
    slot.append(this.diorama.element);
    this.diorama.show(b, s.brand);
    this.diorama.setActive(true);
  }

  private panelHtml(s: GameState): string {
    const o = this.ui.open;
    switch (o.kind) {
      case "none": return "";
      case "city": return cityPanel(s, o.city);
      case "branch": {
        const b = s.branches.find((x) => x.id === o.branchId);
        return b ? branchPanel(s, b) : "";
      }
      case "tool":
        switch (o.tool) {
          case "branches": return branchesPanel(s);
          case "expand": return expandPanel(s);
          case "menu": return menuPanel(s);
          case "research": return researchPanel(s);
          case "finance": return financePanel(s);
          case "milestones": return milestonesPanel(s);
          case "news": return newsPanel(s);
        }
    }
  }

  private openBranch(s: GameState): Branch | undefined {
    const o = this.ui.open;
    return o.kind === "branch" ? s.branches.find((b) => b.id === o.branchId) : undefined;
  }

  private onBranch(fn: (s: GameState, b: Branch) => CommandResult | void): void {
    this.host.run((s) => { const b = this.openBranch(s); return b ? fn(s, b) : undefined; });
  }

  private handleClick(e: MouseEvent): void {
    const target = (e.target as HTMLElement).closest<HTMLElement>("[data-action]");
    if (!target || (target as HTMLButtonElement).disabled) return;
    const d = target.dataset;
    switch (d.action) {
      case "tool": {
        const tool = d.tool;
        if (tool && isToolPanel(tool)) this.setOpen(this.ui.open.kind === "tool" && this.ui.open.tool === tool ? { kind: "none" } : { kind: "tool", tool });
        return;
      }
      case "close-panel": return this.setOpen({ kind: "none" });
      case "view": {
        const v = d.view;
        if (v && isInfoView(v)) { this.ui = { ...this.ui, infoView: v }; this.render(true); this.host.onSelectionChange(); }
        return;
      }
      case "speed": { const sp = parseSpeed(d.speed); if (sp !== undefined) this.host.run((s) => setSpeed(s, sp)); return; }
      case "focus-city": { const c = parseCity(d.city); if (c) { this.host.focusCity(c); this.selectCity(c); } return; }
      case "show-branch": { const id = parseId(d.branch); if (id) this.showBranch(id); return; }
      case "open-branch": { const c = parseCity(d.city), f = parseFormat(d.format); if (c && f) this.host.run((s) => openBranch(s, c, f)); return; }
      case "franchise": { const c = parseCity(d.city), f = parseFormat(d.format); if (c && f) this.host.run((s) => franchiseBranch(s, c, f)); return; }
      case "hub": { const g = parseGroup(d.group); if (g) this.host.run((s) => buildHub(s, g)); return; }
      case "hire": { const r = parseRole(d.role); if (r) this.onBranch((s, b) => hire(s, b, r)); return; }
      case "fire": { const r = parseRole(d.role); if (r) this.onBranch((s, b) => letGo(s, b, r)); return; }
      case "manager": return this.onBranch((_s, b) => toggleManager(b));
      case "upgrade": { const k = parseUpgrade(d.kind); if (k) this.onBranch((s, b) => upgradeBranch(s, b, k)); return; }
      case "marketing": { const m = parseMarketing(d.level); if (m !== undefined) this.onBranch((_s, b) => setMarketing(b, m)); return; }
      case "close-branch": return this.confirmClose();
      case "dish": { const dish = parseDish(d.dish); if (dish) this.host.run((s) => toggleDish(s, dish)); return; }
      case "tier": { const t = parseTier(d.tier); if (t) this.host.run((s) => setTier(s, t)); return; }
      case "research": { const t = parseTech(d.tech); if (t) this.host.run((s) => startResearch(s, t)); return; }
      case "borrow": return this.host.run(borrow);
      case "repay": return this.host.run(repay);
      case "social": return this.host.run(runSocialCampaign);
      case "tv": return this.host.run(runTvCampaign);
      case "new-game": return this.host.requestNewGame(true);
    }
  }

  private confirmClose(): void {
    const s = this.host.state();
    const b = s && this.openBranch(s);
    if (!s || !b) return;
    const name = branchLabel(s, b);
    this.dialog.choose("Close branch?", `Close ${name}${b.franchise ? " and end the franchise agreement" : ""}? Staff are let go and 40% of the build cost comes back.`, [
      { label: "Close it", onChoose: () => { this.host.run((st) => closeBranch(st, b.id)); this.setOpen({ kind: "none" }); } },
      { label: "Keep it open", onChoose: () => {} },
    ]);
  }

  private handleInput(e: Event): void {
    const input = e.target as HTMLInputElement;
    const value = Number(input.value) / 100;
    const s = this.host.state();
    if (!s || !Number.isFinite(value)) return;
    if (input.dataset.input === "price") { setPriceFactor(s, value); this.setText("#price-summary", priceSummary(s)); }
    if (input.dataset.input === "wage") { setWageFactor(s, value); this.setText("#wage-summary", wageSummary(s)); }
  }

  private setText(selector: string, text: string): void {
    const n = this.el.panel.querySelector(selector);
    if (n) n.textContent = text;
  }
}

function skeleton(): string {
  const tools = TOOL_PANELS.map((t) => `<button class="tool" data-action="tool" data-tool="${t}" aria-pressed="false">${icon(t as IconName)}<span>${TOOL_LABELS[t]}</span></button>`).join("");
  const views = INFO_VIEWS.map((v) => `<button class="view-btn" data-action="view" data-view="${v}" aria-pressed="${v === "default"}" title="${VIEW_LABELS[v]}" aria-label="Info view: ${VIEW_LABELS[v]}">${icon(v)}</button>`).join("");
  const speeds = ([0, 1, 3, 8] as const).map((sp) => `<button data-action="speed" data-speed="${sp}" aria-label="${SPEED_LABELS[sp]}">${sp === 0 ? "❚❚" : "▶".repeat(sp === 1 ? 1 : sp === 3 ? 2 : 3)}</button>`).join("");
  return `
  <div class="hud-top">
    <div class="hud-card brand-card"><b id="hud-brand"></b><div id="hud-rating"></div></div>
    <div class="chika" id="hud-chika" aria-live="polite"></div>
    <div class="views-col"><div class="view-stack" id="hud-views">${views}</div><p class="legend" id="hud-legend" hidden></p></div>
  </div>
  <div class="hud-toasts" id="hud-toasts" aria-live="assertive"></div>
  <div class="hud-panel" id="hud-panel" hidden></div>
  <div class="hud-bottom">
    <div class="hb-money"><b id="hud-cash"></b><span id="hud-income"></span><small id="hud-customers"></small></div>
    <nav class="hb-tools" id="hud-tools" aria-label="Tools">${tools}</nav>
    <div class="hb-time"><svg class="clock" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.9" pathLength="100" class="clock-bg"/><circle id="hud-clock-arc" cx="18" cy="18" r="15.9" pathLength="100" class="clock-arc"/></svg>
      <div><small id="hud-date"></small><div class="speeds" id="hud-speeds">${speeds}</div></div></div>
  </div>`;
}

