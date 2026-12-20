import { DAY_SECONDS, HUD_REFRESH_MS, MAX_VISIBLE_DINERS, MAX_VISIBLE_WALKOUTS, SAVE_KEY } from "@/config/constants";
import { Hud, summaryCard } from "@/features/hud";
import {
  actOneComplete, addNews, claimGoals, closeDay, createGame, parseSave, planDay, topProblem,
  type CommandResult, type DayResult, type GameState, type Speed,
} from "@/features/restaurant";
import { RestaurantScene, type CrowdPlan } from "@/features/restaurant-view";
import { mathRng, type Rng } from "@/lib/rng";
import { readJson, writeJson } from "@/lib/storage";

const HOW_TO_PLAY = `<h2>How to play</h2>
  <p><b>Customers come, eat and pay.</b> Watch them walk in.</p>
  <p><b>Tap Shop</b> to buy tables, stoves, staff, dishes and decor.</p>
  <p><b>Follow the goal</b> at the top. If something's wrong, a bubble pops up over your place. Tap it to fix it.</p>`;

/** Owns the game state and the business day, and connects the rules, the 3D restaurant and the HUD. */
export class GameController {
  private state?: GameState;
  private readonly scene: RestaurantScene;
  private readonly hud: Hud;
  private today?: DayResult;
  private dayClock = 0;
  private paidToday = 0;
  private dialogOpen = false;
  private lastFrame = performance.now();
  private lastHud = 0;
  private hudDirty = true;

  constructor(worldRoot: HTMLElement, hudRoot: HTMLElement, private readonly rng: Rng = mathRng) {
    this.scene = new RestaurantScene(worldRoot, rng, { onPaid: (amount) => this.onPaid(amount) });
    this.hud = new Hud(hudRoot, {
      state: () => this.state,
      run: (cmd) => this.run(cmd),
      setSpeed: (speed) => this.setSpeed(speed),
      requestNewGame: () => this.confirmNewGame(),
      onDialogChange: (open) => { this.dialogOpen = open; },
    });
    this.scene.setBubble(this.hud.bubble);
    addEventListener("visibilitychange", () => { if (document.hidden) this.save(); });
    window.claude?.hot?.snapshot(() => this.state);
  }

  start(hotData: unknown): void {
    const saved = parseSave(hotData) ?? parseSave(readJson(SAVE_KEY));
    if (saved) this.load(saved, false);
    else this.hud.dialog.newGame((brand) => this.begin(brand), false);
    requestAnimationFrame((t) => this.frame(t));
  }

  private begin(brand: string): void {
    const s = createGame(brand);
    addNews(s, `${brand} opens its first stall. Kain tayo!`, "good");
    this.load(s, true);
  }

  private load(s: GameState, fresh: boolean): void {
    this.state = s;
    this.claimGoals(s);
    this.scene.sync(s);
    this.hud.setProblem(topProblem(s, s.history.at(-1)));
    this.hud.render(true);
    if (fresh) this.hud.dialog.card(HOW_TO_PLAY, [{ label: "Open for business", onChoose: () => this.openDay() }]);
    else this.openDay();
    this.save();
  }

  private confirmNewGame(): void {
    this.hud.dialog.choose("Start over?", "This closes your restaurant for good and starts a new stall.", [
      { label: "Yes, start over", onChoose: () => this.hud.dialog.newGame((brand) => this.begin(brand), true) },
      { label: "Keep playing", onChoose: () => {} },
    ]);
  }

  /** Plans a new business day and sends the crowd in. */
  private openDay(): void {
    const s = this.state;
    if (!s) return;
    const day = planDay(s, this.rng);
    this.today = day;
    this.dayClock = 0;
    this.paidToday = 0;
    const visible = Math.min(day.served, MAX_VISIBLE_DINERS);
    const crowd: CrowdPlan = {
      served: visible,
      lost: Math.min(day.lost, MAX_VISIBLE_WALKOUTS),
      billEach: visible ? day.revenue / visible : 0,
      happyChance: Math.min(0.95, Math.max(0.1, (day.ratingAfter - 1.5) / 3)),
      dayLength: DAY_SECONDS,
    };
    this.scene.startDay(crowd, Math.min(1, day.served / 60));
    this.hudDirty = true;
  }

  private closeDayAndReport(): void {
    const s = this.state, day = this.today;
    if (!s || !day) return;
    this.onPaid(this.scene.closeUp());
    closeDay(s, day, this.paidToday);
    this.today = undefined;
    const finishedBefore = actOneComplete(s);
    this.claimGoals(s);
    const problem = topProblem(s, day);
    this.hud.setProblem(problem);
    this.scene.sync(s);
    this.hud.render(true);
    this.save();
    if (!finishedBefore && actOneComplete(s)) {
      this.hud.dialog.card(`<h2>Act 1 complete!</h2><p>${s.brand} went from a street stall to a real restaurant in ${s.day} days.</p><p>Next update: chase <b>Golden Spoons</b> and <b>franchise</b> across the Philippines. Keep playing until then.</p>`, [{ label: "Keep cooking", onChoose: () => this.openDay() }]);
    } else if (s.skipSummaries) {
      this.openDay();
    } else {
      this.hud.dialog.card(summaryCard(day, problem) + `<label class="skip"><input type="checkbox" id="skip-summaries"> Skip these from now on</label>`, [
        { label: "Open tomorrow", onChoose: () => this.openDay() },
        { label: "Shop first", onChoose: () => { this.openDay(); this.hud.openShop(problem?.tab ?? "tables", problem?.item); } },
      ]);
      const skip = document.getElementById("skip-summaries");
      skip?.addEventListener("change", () => { if (this.state && skip instanceof HTMLInputElement) this.state.skipSummaries = skip.checked; });
    }
  }

  private claimGoals(s: GameState): void {
    for (const g of claimGoals(s)) this.hud.toast(`Goal done: ${g.title}! +₱${g.reward.toLocaleString("en-PH")}`, "good");
  }

  private onPaid(amount: number): void {
    const s = this.state;
    if (!s || amount <= 0) return;
    s.cash += amount;
    this.paidToday += amount;
    this.hud.updateCash(s.cash, this.paidToday);
  }

  private run(command: (s: GameState) => CommandResult | void): void {
    const s = this.state;
    if (!s) return;
    const result = command(s);
    if (result && !result.ok) this.hud.toast(result.reason);
    else if (result?.message) this.hud.toast(result.message, "good");
    this.claimGoals(s);
    this.scene.sync(s);
    this.hud.render(true, this.paidToday);
  }

  private setSpeed(speed: Speed): void {
    if (this.state) this.state.speed = speed;
    this.hud.render(true, this.paidToday);
  }

  private frame(now: number): void {
    const realDt = Math.min(0.1, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    const s = this.state;
    const running = !!s && !!this.today && !this.dialogOpen;
    const gameDt = running && s ? realDt * s.speed : 0;
    if (running) {
      this.dayClock += gameDt;
      if (this.dayClock >= DAY_SECONDS) this.closeDayAndReport();
    }
    if (this.hudDirty && now - this.lastHud > HUD_REFRESH_MS) {
      this.hud.render(false, this.paidToday);
      this.lastHud = now;
      this.hudDirty = false;
    }
    const progress = Math.min(1, this.dayClock / DAY_SECONDS);
    this.hud.frame(progress);
    this.scene.frame(now, gameDt, progress);
    requestAnimationFrame((t) => this.frame(t));
  }

  private save(): void {
    if (this.state) writeJson(SAVE_KEY, this.state);
  }
}
