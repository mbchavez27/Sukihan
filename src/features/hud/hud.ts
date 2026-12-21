import { isCityId, type CityId } from "@/features/game-data";
import {
  ALL_CITIES, MAX_SPOONS, isShopTab, bookInspector, daysLeft, buy, currentGoal, franchiseUnlocked, isItemKey, letGo, openFranchise, stageOf,
  trainFranchisees, callBack, restChef, trainChef, autoPrep, dateOf,
  type CommandResult, type GameState, type ItemKey, type NewsItem, type Prep, type Problem, type ProblemFix, type ShopTab, type Speed,
} from "@/features/restaurant";
import { calendarPanel, clockTime, kitchenPanel, prepCard, updatePrep } from "./manager";
import { pesoExact, signedPeso } from "@/lib/format";
import { Dialog } from "./components/dialog";
import { MainMenu } from "./components/main-menu";
import { confetti } from "./components/confetti";
import { esc, icon, stars } from "./components/html";
import { coachTarget } from "./domain/coach";
import type { WhyId } from "./domain/explain";
import { TUTORIAL_STEPS, nextStep, type TutorEvent, type TutorPlace } from "./domain/tutorial";
import { Coach } from "./components/coach";
import { cashTip, fameTip, placeTip, starWord, starsTip, statusLine, type FloorStatus } from "./domain/status";
import { BILI_TABS, cityPanel, franchisePanel, hubOf, isBiliTab, kusinaPanel, listaPanel, moodPanel, negosyoPanel, type BiliTab, type KusinaTab, type ListaTab, type NegosyoTab } from "./panels";

type Command = (s: GameState) => CommandResult | void;
export type View = "restaurant" | "map";

export interface HudHost {
  readonly state: () => GameState | undefined;
  /** Runs a player command against the game, then refreshes the HUD and the 3D scenes. */
  readonly run: (command: Command) => void;
  readonly setSpeed: (speed: Speed) => void;
  readonly setView: (view: View) => void;
  readonly focusCity: (id: CityId) => void;
  readonly setMuted: (muted: boolean) => void;
  readonly setPixelArt: (on: boolean) => void;
  readonly requestNewGame: () => void;
  /** Opens the main menu over the game (and pauses it). */
  readonly openMenu: () => void;
  readonly onDialogChange: (open: boolean) => void;
  /** True while customers are in; chef changes then start tomorrow. */
  readonly dayRunning: () => boolean;
  /** Ayos mode: open it, nudge the piece in hand, reset the layout, or finish. */
  readonly arrange: (action: AyosAction) => void;
  /** The tutorial moved on (or was skipped): save, and calm the guests or not. */
  readonly tutorialChanged: () => void;
}

export type AyosAction =
  | { readonly kind: "open" }
  | { readonly kind: "nudge"; readonly dc: number; readonly dr: number }
  | { readonly kind: "reset" }
  | { readonly kind: "done" };

/** What the Ayos bar says: the piece in hand, if any. */
export interface AyosBar { readonly holding?: string; readonly note?: string }

/** Exactly one sheet is open at a time. */
type Sheet =
  | { readonly kind: "none" }
  | { readonly kind: "kusina"; readonly tab: KusinaTab; readonly highlight?: ItemKey }
  | { readonly kind: "negosyo"; readonly tab: NegosyoTab; readonly bili: BiliTab; readonly highlight?: ItemKey }
  | { readonly kind: "franchise" }
  | { readonly kind: "calendar" }
  | { readonly kind: "mood" }
  | { readonly kind: "lista"; readonly tab: ListaTab }
  | { readonly kind: "city"; readonly city: CityId };

const SPEED_BUTTONS: ReadonlyArray<readonly [Speed, "pause" | "play" | "fast", string]> = [[0, "pause", "Pause"], [1, "play", "Play"], [2, "fast", "Fast"]];

/** The simple HUD: cash, a goal, two hubs (Kusina and Negosyo), the day clock, and the two trophy tracks. */
export class Hud {
  readonly dialog: Dialog;
  readonly menu: MainMenu;
  readonly bubble: HTMLButtonElement;
  private sheet: Sheet = { kind: "none" };
  private view: View = "restaurant";
  private problem?: Problem;
  private interacting = false;
  /** The newest chika the player has seen in Lista; anything newer lights the dot. */
  private seenNews?: NewsItem;
  private readonly coach: Coach;
  private tutorPlace?: TutorPlace;
  private floor?: FloorStatus;
  private closedFor: "morning" | "night" = "morning";
  private readonly root: HTMLElement;
  private readonly el: Record<"brand" | "stars" | "place" | "fame" | "cash" | "today" | "clock" | "speeds" | "panel" | "toasts" | "actions" | "time" | "rush" | "ayos" | "status" | "money", HTMLElement>;

  constructor(root: HTMLElement, private readonly host: HudHost) {
    this.root = root;
    root.innerHTML = skeleton();
    const q = (sel: string) => { const n = root.querySelector<HTMLElement>(sel); if (!n) throw new Error(`HUD element missing: ${sel}`); return n; };
    this.el = { brand: q("#hud-brand"), stars: q("#hud-stars"), place: q("#hud-place"), fame: q("#hud-fame"), cash: q("#hud-cash"), today: q("#hud-today"), clock: q("#hud-clock-arc"), speeds: q("#hud-speeds"), panel: q("#hud-panel"), toasts: q("#hud-toasts"), actions: q("#hud-actions"), time: q("#hud-time"), rush: q("#hud-rush"), ayos: q("#hud-ayos"), status: q("#hud-status"), money: q("#hud-money") };
    this.menu = new MainMenu(root, (open) => { root.classList.toggle("menu-open", open); host.onDialogChange(open || this.dialog.isOpen); this.refreshCoach(); });
    this.dialog = new Dialog(root, (open) => host.onDialogChange(open || this.menu.isOpen));
    this.bubble = document.createElement("button");
    this.bubble.className = "problem-bubble";
    this.bubble.hidden = true;
    this.bubble.addEventListener("click", () => { if (this.problem) this.followFix(this.problem.fix); });
    root.addEventListener("click", (e) => this.handleClick(e));
    this.coach = new Coach(root, () => this.tutorEvent("next"), () => this.skipTutorial());
    this.el.panel.addEventListener("pointerdown", () => { this.interacting = true; });
    addEventListener("pointerup", () => { this.interacting = false; });
    addEventListener("pointercancel", () => { this.interacting = false; });
    addEventListener("keydown", (e) => {
      if (this.root.classList.contains("arranging") && !this.dialog.isOpen) {
        const nudge: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
        const d = nudge[e.key];
        if (d) { e.preventDefault(); host.arrange({ kind: "nudge", dc: d[0], dr: d[1] }); }
        else if (e.key === "Escape" || e.key === "Enter") host.arrange({ kind: "done" });
        return;
      }
      if (e.key !== "Escape" || this.dialog.isOpen) return;
      if (this.menu.isOpen) { if (this.menu.canResume) this.menu.close(); }
      else if (this.sheet.kind !== "none") this.setSheet({ kind: "none" });
      else if (host.state()) host.openMenu();
    });
  }

  get currentView(): View { return this.view; }
  get selectedCity(): CityId | undefined { return this.sheet.kind === "city" ? this.sheet.city : undefined; }

  /** The problem (or good news) to show in the bubble above the restaurant, or none. */
  setProblem(p: Problem | undefined): void {
    this.problem = p;
    this.bubble.hidden = !p || this.view !== "restaurant";
    this.bubble.classList.toggle("good", !!p?.good);
    if (p) this.bubble.innerHTML = `<b>${esc(p.title)}</b><span>${esc(p.tip)}</span><em>${p.good ? "Tap to open" : "Tap to fix"}</em>`;
  }

  /** During service the problem bubble shrinks to its title so requests stay in view. */
  setServiceMode(on: boolean): void {
    this.bubble.classList.toggle("mini", on);
    // The bubble lives in the 3D label layer, not under the HUD, so it carries its own flag.
    this.bubble.classList.toggle("serving", on);
    this.root.classList.toggle("serving", on);
  }

  /** Opens wherever a shop tab lives now: menu and kitchen under Kusina, the rest under Negosyo › Bili. */
  openShop(tab: ShopTab, highlight?: ItemKey): void {
    this.showView("restaurant");
    this.setSheet(shopSheet(tab, highlight));
    if (highlight) requestAnimationFrame(() => this.el.panel.querySelector(`#item-${highlight.replace(":", "-")}`)?.scrollIntoView({ block: "center", behavior: "smooth" }));
  }

  /** Map taps land here: open that city's card, or the franchise overview when tapping empty sea. */
  selectCity(id: CityId | undefined): void {
    this.setSheet(id ? { kind: "city", city: id } : { kind: "franchise" });
  }

  celebrate(): void { confetti(this.root); }

  // ---------- tutorial ----------

  /** Tells the tutorial what the player just did. */
  tutorEvent(e: TutorEvent | "next"): void {
    const s = this.host.state();
    if (!s || s.tutorial === undefined) return;
    const next = nextStep(s.tutorial, e);
    if (next === s.tutorial) return;
    s.tutorial = next;
    this.refreshCoach();
    this.host.tutorialChanged();
  }

  /** Which screen the player is on, so each step shows in the right place. */
  setTutorPlace(place: TutorPlace | undefined): void {
    this.tutorPlace = place;
    this.refreshCoach();
  }

  refreshCoach(): void {
    const s = this.host.state();
    const step = s?.tutorial === undefined ? undefined : TUTORIAL_STEPS[s.tutorial];
    // Called from the menu's constructor too, before the coach exists.
    if (s?.tutorial !== undefined && step && step.place === this.tutorPlace && !this.menu?.isOpen) this.coach?.show(step, s.tutorial + 1, TUTORIAL_STEPS.length);
    else this.coach?.hide();
  }

  /** Ends the walkthrough for good (the coach's Skip link and the menu switch). */
  skipTutorial(): void {
    const s = this.host.state();
    if (!s) return;
    s.tutorial = undefined;
    this.coach.hide();
    this.host.tutorialChanged();
  }

  /** Shows the Ayos bar (and hides the rest of the HUD), or puts the HUD back. */
  setArranging(bar: AyosBar | undefined): void {
    this.root.classList.toggle("arranging", !!bar);
    this.el.ayos.hidden = !bar;
    if (!bar) return;
    if (this.sheet.kind !== "none") this.setSheet({ kind: "none" });
    const held = !!bar.holding;
    const arrow = (dc: number, dr: number, label: string, glyph: string) =>
      `<button class="ayos-arrow" data-action="ayos-move" data-dc="${dc}" data-dr="${dr}" aria-label="${label}" ${held ? "" : "disabled"}>${glyph}</button>`;
    this.el.ayos.innerHTML = `
      <div class="ayos-head"><b>Ayos</b><span>${held ? `Moving: ${esc(bar.holding ?? "")}` : "Tap a Move tag"}</span></div>
      <p class="ayos-hint">${esc(bar.note ?? (held ? "Tap a tile on the floor, or use the arrows. Keep a path from the door to every table." : "Pick a table, stove or decor to move it. Guests need a path to every table."))}</p>
      <div class="ayos-pad" role="group" aria-label="Nudge">${arrow(0, -1, "Move back", "↑")}${arrow(-1, 0, "Move left", "←")}${arrow(1, 0, "Move right", "→")}${arrow(0, 1, "Move forward", "↓")}</div>
      <div class="ayos-actions"><button class="btn" data-action="ayos-reset">Reset</button><button class="btn primary" data-action="ayos-done">Done</button></div>`;
  }

  toast(text: string, tone: "bad" | "good" = "bad"): void {
    // The same message twice in a row just stays up a little longer.
    const last = this.el.toasts.firstElementChild;
    if (last instanceof HTMLElement && last.textContent === text) { last.dataset.until = String(Date.now() + 3000); return; }
    const t = document.createElement("div");
    t.className = `toast ${tone}`;
    t.textContent = text;
    this.el.toasts.prepend(t);
    const max = innerWidth < 600 ? 2 : 3;
    while (this.el.toasts.children.length > max) this.el.toasts.lastElementChild?.remove();
    t.dataset.until = String(Date.now() + 3000);
    const expire = () => { const left = Number(t.dataset.until) - Date.now(); if (left > 0) setTimeout(expire, left); else t.remove(); };
    setTimeout(expire, 3000);
  }

  /** Refreshes numbers and the open sheet. Skips rebuilding the sheet while it's being touched. */
  render(force = false, todayEarned = 0): void {
    const s = this.host.state();
    if (!s) return;
    this.el.brand.textContent = s.brand;
    this.el.stars.innerHTML = `${stars(s.rating)} <b>${s.rating.toFixed(1)}</b> <small class="star-word">${starWord(s.rating)}</small>`;
    this.tip(this.el.stars, starsTip(s));
    this.el.stars.closest(".brand-card")?.classList.toggle("danger", s.lowStarDays > 0);
    const today = dateOf(s.day + 1);
    this.el.place.textContent = `${stageOf(s.stage).name} · ${today.label}`;
    this.el.place.classList.toggle("special", today.kind === "weekend" || today.payday || !!today.holiday);
    this.tip(this.el.place, placeTip(s));
    this.el.fame.textContent = String(Math.round(s.fame));
    this.tip(this.el.fame.closest(".fame-chip"), fameTip(s));
    this.renderStatus(s);
    this.updateCash(s.cash, todayEarned);
    this.el.cash.classList.toggle("bad", s.cash < 0);
    this.renderActions(s);
    this.el.speeds.querySelectorAll<HTMLButtonElement>("[data-speed]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.speed === String(s.speed))));
    if (force || !this.interacting) this.renderSheet(s);
  }

  /** Per-frame: the day clock. */
  frame(dayProgress: number): void {
    this.el.clock.style.strokeDashoffset = String(100 - dayProgress * 100);
    const t = clockTime(dayProgress);
    if (this.el.time.textContent !== t) this.el.time.textContent = t;
  }

  /** The "Lunch rush" / "Dinner rush" badge by the clock. */
  setRush(rush: "lunch" | "dinner" | undefined): void {
    this.el.rush.hidden = !rush;
    this.el.rush.textContent = rush === "lunch" ? "Lunch rush" : rush === "dinner" ? "Dinner rush" : "";
  }

  /** The morning card. Calls `onOpen` with the plan when the player opens the doors. */
  morningPrep(s: GameState, onOpen: (prep: Prep) => void): void {
    let prep = autoPrep(s);
    const open = new Set<WhyId>();
    this.dialog.card(`<div class="prep stage-${s.stage}">${prepCard(s, prep, open)}</div>`, [{ label: "Open at 10 AM", onChoose: () => { this.tutorEvent("open"); this.setTutorPlace("floor"); onOpen(prep); } }]);
    this.setTutorPlace("morning");
    const body = this.root.querySelector<HTMLElement>(".dialog-backdrop .prep");
    if (!body) return;
    const redraw = () => { body.innerHTML = prepCard(s, prep, open); };
    body.addEventListener("change", (e) => { const t = e.target; if (t instanceof HTMLInputElement && t.dataset.prep === "auto") s.autoPrep = t.checked; });
    body.addEventListener("click", (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>("[data-prep], [data-action], [data-why]");
      if (!t) return;
      const why = t.dataset.why;
      if (why === "special" || why === "price" || why === "market" || why === "plates") {
        if (!open.delete(why)) open.add(why);
        redraw();
        body.querySelector<HTMLElement>(`[data-why="${why}"]`)?.focus();
        return;
      }
      if (t.dataset.prep && t.dataset.prep !== "auto") {
        prep = updatePrep(s, prep, t.dataset);
        redraw();
        if (t.dataset.prep === "special") this.tutorEvent("special");
        if (t.dataset.prep === "suggest") this.tutorEvent("suggest");
      }
      // Chef buttons run through the normal command path first; redraw after it.
      else if (t.dataset.action) setTimeout(redraw, 0);
    });
  }

  /** Live floor numbers while open; undefined when closed (morning or night). */
  setFloorStatus(floor: FloorStatus | undefined, closedFor: "morning" | "night" = "morning"): void {
    this.floor = floor;
    this.closedFor = closedFor;
    const s = this.host.state();
    if (s) this.renderStatus(s);
  }

  private renderStatus(s: GameState): void {
    const line = statusLine(s, this.floor, this.closedFor);
    if (this.el.status.textContent !== line.text) this.el.status.textContent = line.text;
    this.el.status.classList.toggle("alert", line.alert);
    this.el.status.classList.toggle("open", !!this.floor);
    this.tip(this.el.status, line.tip);
  }

  /** Hover text for a HUD number, mirrored for screen readers. */
  private tip(el: Element | null, text: string): void {
    if (!el || el.getAttribute("data-tip") === text) return;
    el.setAttribute("data-tip", text);
    // Buttons keep their action as their name; the explanation rides along as a description.
    el.setAttribute(el.tagName === "BUTTON" ? "aria-description" : "aria-label", text);
  }

  /** Fast path for money arriving during the day. */
  updateCash(cash: number, todayEarned: number, gained = 0): void {
    this.el.cash.textContent = pesoExact(cash);
    const st = this.host.state();
    if (st) this.tip(this.el.money, cashTip(st, todayEarned));
    if (gained > 0) this.popCash(gained);
    const danger = this.host.state() ? daysLeft(this.host.state() as GameState) : undefined;
    this.el.today.textContent = danger?.reason === "bankrupt" ? `In debt · ${danger.days} day${danger.days === 1 ? "" : "s"} to fix it` : `${signedPeso(todayEarned)} today`;
    this.el.cash.closest(".hb-money")?.classList.toggle("danger", danger?.reason === "bankrupt");
  }

  /** A "+₱150" that floats up from the cash card, so every payment is felt. */
  private popCash(amount: number): void {
    const card = this.el.cash.closest(".hb-money");
    if (!card) return;
    const pop = document.createElement("span");
    pop.className = "cash-pop";
    pop.textContent = `+${pesoExact(amount)}`;
    card.append(pop);
    setTimeout(() => pop.remove(), 1100);
    card.classList.remove("bump");
    void (card as HTMLElement).offsetWidth;
    card.classList.add("bump");
  }

  private followFix(fix: ProblemFix): void {
    switch (fix.kind) {
      case "shop": return this.openShop(fix.tab, fix.item);
      case "map": this.showView("map"); return this.setSheet({ kind: "franchise" });
      case "spoons": return this.openNegosyo("spoons");
      case "chefs": return this.setSheet({ kind: "kusina", tab: "chefs" });
    }
  }

  private showView(view: View): void {
    if (view === this.view) return;
    this.view = view;
    this.root.classList.toggle("map-view", view === "map");
    this.bubble.hidden = !this.problem || view !== "restaurant";
    this.host.setView(view);
  }

  /** How far the current goal is, for the bar on the Lista button (Act 1 goal, then the two trophy tracks). */
  private goalFill(s: GameState): { readonly fill: number; readonly label: string } {
    const g = currentGoal(s);
    if (g) {
      const [cur, target] = g.progress(s);
      return { fill: Math.max(0, Math.min(1, cur / target)), label: `Goal: ${g.title}, ${Math.min(cur, target)} of ${target}` };
    }
    const done = (s.spoons / MAX_SPOONS + s.franchises.length / ALL_CITIES) / 2;
    return { fill: done, label: `Golden Spoons ${s.spoons} of ${MAX_SPOONS}, cities ${s.franchises.length} of ${ALL_CITIES}` };
  }

  /** The three hubs. A hand points at the one holding what the current goal needs; Kusina shakes when chefs are worn out. */
  private renderActions(s: GameState): void {
    const target = coachTarget(s);
    const coachHub = target && this.view === "restaurant" ? hubOf(target.tab) : undefined;
    const open = this.sheet.kind;
    const tired = s.chefs.some((c) => !c.off && c.energy < 0.3);
    const hand = '<i class="hand" aria-hidden="true">Tap!</i>';
    const hub = (id: "kusina" | "negosyo", label: string, ic: "chef" | "store", extra = "") => {
      const coach = coachHub === id && open !== id;
      return `<button class="hub-btn ${coach ? "coach" : ""} ${extra}" data-action="sheet" data-sheet="${id}" aria-pressed="${open === id}">${icon(ic)}<span>${label}</span>${coach ? hand : ""}</button>`;
    };
    const goal = this.goalFill(s);
    const unread = !!s.news[0] && s.news[0] !== this.seenNews && !(open === "lista" && this.sheet.kind === "lista" && this.sheet.tab === "chika");
    const lista = `<button class="hub-btn lista ${unread ? "unread" : ""}" data-action="sheet" data-sheet="lista" aria-pressed="${open === "lista"}"
      aria-label="Lista: goals and chika. ${esc(goal.label)}${unread ? ". New chika" : ""}">${icon("list")}<span>Lista</span>
      <span class="hub-meter" aria-hidden="true"><i style="width:${Math.round(goal.fill * 100)}%"></i></span>${unread ? '<i class="hub-dot" aria-hidden="true"></i>' : ""}</button>`;
    this.el.actions.innerHTML = hub("kusina", "Kusina", "chef", tired ? "alert" : "") + lista + (this.view === "map"
      ? `<button class="hub-btn back" data-action="back" aria-label="Back to your restaurant">${icon("home")}<span>Kainan</span></button>`
      : hub("negosyo", "Negosyo", "store"));
  }

  private openLista(tab: ListaTab): void {
    this.showView("restaurant");
    this.setSheet({ kind: "lista", tab });
  }

  private openNegosyo(tab: NegosyoTab): void {
    this.showView("restaurant");
    this.setSheet({ kind: "negosyo", tab, bili: this.sheet.kind === "negosyo" ? this.sheet.bili : "tables" });
  }

  private setSheet(sheet: Sheet): void {
    this.sheet = sheet;
    this.render(true);
    if (!("highlight" in sheet) || !sheet.highlight) this.el.panel.querySelector(".panel-body")?.scrollTo({ top: 0 });
  }

  private renderSheet(s: GameState): void {
    const sh = this.sheet;
    const coach = coachTarget(s);
    const html = (() => {
      switch (sh.kind) {
        case "none": return "";
        case "kusina": {
          const want = coach && hubOf(coach.tab) === "kusina" ? (coach.tab === "menu" ? "menu" : "gear") : undefined;
          const tab = sh.tab === "chefs" && !s.chefs.length ? "menu" : sh.tab;
          return kusinaPanel(s, tab, kitchenPanel(s, this.host.dayRunning()), sh.highlight ?? (want === tab ? coach?.item : undefined), want);
        }
        case "negosyo": {
          const want = coach && hubOf(coach.tab) === "negosyo" && isBiliTab(coach.tab) ? coach.tab : undefined;
          const tab = sh.tab === "spoons" && !franchiseUnlocked(s) ? "bili" : sh.tab;
          return negosyoPanel(s, tab, sh.bili, sh.highlight ?? (want === sh.bili && tab === "bili" ? coach?.item : undefined), want && { tab: "bili", bili: want });
        }
        case "franchise": return franchisePanel(s);
        case "calendar": return calendarPanel(s);
        case "mood": return moodPanel(s);
        case "lista":
          if (sh.tab === "chika") this.seenNews = s.news[0];
          return listaPanel(s, sh.tab);
        case "city": return cityPanel(s, sh.city);
      }
    })();
    const scroll = this.el.panel.querySelector(".panel-body")?.scrollTop ?? 0;
    this.el.panel.innerHTML = html;
    this.el.panel.hidden = html === "";
    this.el.panel.querySelector(".panel-body")?.scrollTo({ top: scroll });
    this.root.classList.toggle("sheet-open", html !== "");
  }

  private handleClick(e: MouseEvent): void {
    const target = (e.target as HTMLElement).closest<HTMLElement>("[data-action]");
    if (!target || (target as HTMLButtonElement).disabled) return;
    const d = target.dataset;
    switch (d.action) {
      case "sheet": {
        const want = d.sheet;
        if (this.sheet.kind === want) return this.setSheet({ kind: "none" });
        const c = this.host.state();
        // A hub opens where it's most useful: the problem's fix, then the coach's target, then its first tab.
        const fix = this.problem?.fix.kind === "shop" ? this.problem.fix.tab : c && coachTarget(c)?.tab;
        if (want === "kusina") return this.setSheet(fix && hubOf(fix) === "kusina" ? shopSheet(fix) : { kind: "kusina", tab: "menu" });
        if (want === "negosyo") return this.setSheet(fix && hubOf(fix) === "negosyo" ? shopSheet(fix) : { kind: "negosyo", tab: "bili", bili: "tables" });
        if (want === "lista") return this.openLista(this.sheet.kind === "lista" ? this.sheet.tab : "chika");
        if (want === "news") return this.openLista("chika");
        if (want === "spoons") return this.openNegosyo("spoons");
        if (want === "calendar") return this.setSheet({ kind: "calendar" });
        if (want === "mood") return this.setSheet({ kind: "mood" });
        return;
      }
      case "open-map": this.showView("map"); return this.setSheet({ kind: "franchise" });
      case "back": this.showView("restaurant"); return this.setSheet({ kind: "none" });
      case "close-panel": return this.setSheet({ kind: "none" });
      case "advice-fix": {
        const f = d.fix, tab = d.tab, item = d.item;
        if (f === "shop" && tab && isShopTab(tab)) return this.followFix({ kind: "shop", tab, item: item && isItemKey(item) ? item : undefined });
        if (f === "map" || f === "spoons" || f === "chefs") return this.followFix({ kind: f });
        return;
      }
      case "hub-tab": {
        const t = d.tab;
        if (d.hub === "kusina" && (t === "menu" || t === "gear" || t === "chefs")) return this.setSheet({ kind: "kusina", tab: t });
        if (d.hub === "negosyo" && (t === "bili" || t === "spoons")) return this.openNegosyo(t);
        if (d.hub === "lista" && (t === "goals" || t === "chika")) return this.openLista(t);
        return;
      }
      case "bili-tab": { const t = d.tab; if (t && isBiliTab(t)) this.setSheet({ kind: "negosyo", tab: "bili", bili: t }); return; }
      case "buy": { const key = d.item; if (key && isItemKey(key)) this.host.run((s) => buy(s, key)); return; }
      case "let-go": { const role = d.role; if (role === "server" || role === "cleaner") this.host.run((s) => letGo(s, role)); return; }
      case "book-inspector": return this.host.run(bookInspector);
      case "train": return this.host.run(trainFranchisees);
      case "chef-rest": return this.host.run((s) => restChef(s, Number(d.chef)));
      case "chef-train": return this.host.run((s) => trainChef(s, Number(d.chef)));
      case "chef-back": return this.host.run((s) => callBack(s, Number(d.chef)));
      case "franchise": { const c = d.city; if (c && isCityId(c)) this.host.run((s) => openFranchise(s, c)); return; }
      case "city": { const c = d.city; if (c && isCityId(c)) { this.host.focusCity(c); this.setSheet({ kind: "city", city: c }); } return; }
      case "speed": { const sp = Number(d.speed); if (sp === 0 || sp === 1 || sp === 2) this.host.setSpeed(sp); return; }
      case "mute": { const s = this.host.state(); if (s) this.host.setMuted(!s.muted); return; }
      case "pixel": { const s = this.host.state(); if (s) this.host.setPixelArt(!s.pixelArt); return; }
      case "ayos": return this.host.arrange({ kind: "open" });
      case "open-shop": { const tab = d.tab, item = d.item; if (tab && isShopTab(tab)) this.openShop(tab, item && isItemKey(item) ? item : undefined); return; }
      case "ayos-move": return this.host.arrange({ kind: "nudge", dc: Number(d.dc), dr: Number(d.dr) });
      case "ayos-reset": return this.host.arrange({ kind: "reset" });
      case "ayos-done": return this.host.arrange({ kind: "done" });
      case "new-game": return this.host.requestNewGame();
      case "menu": return this.host.openMenu();
    }
  }
}

/** The sheet that holds a shop tab: Kusina for food and kitchen, Negosyo › Bili for the rest. */
function shopSheet(tab: ShopTab, highlight?: ItemKey): Sheet {
  if (tab === "menu" || tab === "kitchen") return { kind: "kusina", tab: tab === "menu" ? "menu" : "gear", highlight };
  return { kind: "negosyo", tab: "bili", bili: isBiliTab(tab) ? tab : BILI_TABS[0], highlight };
}

function skeleton(): string {
  const speeds = SPEED_BUTTONS.map(([sp, ic, label]) => `<button data-action="speed" data-speed="${sp}" aria-label="${label}">${icon(ic)}</button>`).join("");
  return `
  <div class="hud-top">
    <div class="hud-card brand-card"><b id="hud-brand"></b>
      <div class="status-row"><button id="hud-stars" class="stars-row" data-action="sheet" data-sheet="mood" aria-label="Why these stars?"></button><span class="fame-chip" tabindex="0" role="note">${icon("fame")}<b id="hud-fame"></b> fame</span></div>
      <button id="hud-place" class="date-btn" data-action="sheet" data-sheet="calendar" aria-label="Open the calendar"></button>
      <span id="hud-status" class="status-line" tabindex="0" role="status"></span>
      <i class="banderitas" aria-hidden="true"></i></div>
    <div class="hud-settings"><button id="hud-menu" data-action="menu" aria-label="Main menu">${icon("burger")}</button></div>
  </div>
  <div class="hud-toasts" id="hud-toasts" aria-live="assertive"></div>
  <div class="hud-panel" id="hud-panel" hidden></div>
  <section class="ayos-bar" id="hud-ayos" aria-label="Arrange your place" hidden></section>
  <div class="hud-bottom">
    <div class="hb-money" id="hud-money" tabindex="0" role="note" data-tip-up><span class="coin-bag">${icon("coin")}</span><div><b id="hud-cash"></b><small id="hud-today"></small></div></div>
    <nav class="hb-actions" id="hud-actions" aria-label="Main"></nav>
    <div class="hb-time"><svg class="clock" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.9" pathLength="100" class="clock-bg"/><circle id="hud-clock-arc" cx="18" cy="18" r="15.9" pathLength="100" class="clock-arc"/></svg><b class="clock-time" id="hud-time">10:00 AM</b><span class="rush-badge" id="hud-rush" hidden></span>
      <div class="speeds" id="hud-speeds">${speeds}</div></div>
  </div>`;
}
