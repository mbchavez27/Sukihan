import { AUTOSAVE_EVERY_DAYS, DAY_MS, HUD_REFRESH_MS, MAX_DAYS_PER_FRAME, SAVE_KEY } from "@/config/constants";
import { getCity, type CityId } from "@/features/game-data";
import { Hud } from "@/features/hud";
import {
  FINAL_GOAL_ID, citiesWithBranches, claimGoals, companyValuation, createGame, formatGameDate, isBankrupt, newBranch, parseSave, rollEvent, simulateDay,
  type CommandResult, type GameState,
} from "@/features/simulation";
import { World, toWorldView } from "@/features/world";
import { peso } from "@/lib/format";
import { mathRng, type Rng } from "@/lib/rng";
import { readJson, writeJson } from "@/lib/storage";

const HOW_TO_PLAY = "Tap a branch in Branches to see what limits sales: seats, cooks, servers or demand, and fix it. Set prices and dishes in Menu; richer cities pay more. Research new dishes and formats. Expand from the map: island groups without a supply hub pay 25% more for food. Managers auto-staff branches, and franchises come later. Win by opening in all 21 cities. Drag to pan, pinch or scroll to zoom, two fingers or right-drag to rotate.";

/** Owns the game state and the clock, and wires the simulation to the world and the HUD. */
export class GameController {
  private state?: GameState;
  private readonly world: World;
  private readonly hud: Hud;
  private accumulated = 0;
  private lastFrame = performance.now();
  private lastHudRender = 0;
  private hudDirty = true;
  private dialogOpen = false;

  constructor(worldRoot: HTMLElement, hudRoot: HTMLElement, private readonly rng: Rng = mathRng) {
    this.world = new World(worldRoot, { onSelectCity: (id) => this.hud.selectCity(id) });
    this.hud = new Hud(hudRoot, {
      state: () => this.state,
      run: (cmd) => this.run(cmd),
      onSelectionChange: () => this.syncWorld(),
      focusCity: (id) => this.world.focusCity(id),
      requestNewGame: (canCancel) => this.askNewGame(canCancel),
      onDialogChange: (open) => { this.dialogOpen = open; },
    });
    addEventListener("visibilitychange", () => { if (document.hidden) this.save(); });
    window.claude?.hot?.snapshot(() => this.state);
  }

  start(hotData: unknown): void {
    const restored = parseSave(hotData) ?? parseSave(readJson(SAVE_KEY));
    if (restored) {
      this.load(restored);
      this.hud.dialog.choose("Welcome back", `${restored.brand} · ${formatGameDate(restored.day)} · ${peso(restored.cash)} cash.`, [
        { label: "Continue", onChoose: () => {} },
        { label: "New game", onChoose: () => this.askNewGame(false) },
      ]);
    } else {
      this.askNewGame(false);
    }
    requestAnimationFrame((t) => this.frame(t));
  }

  private load(s: GameState): void {
    this.state = s;
    this.hud.render(true);
    this.syncWorld();
    this.world.focusCity(s.home, 60);
  }

  private askNewGame(canCancel: boolean): void {
    this.hud.dialog.newGame((brand, home) => this.begin(brand, home), canCancel);
  }

  private begin(brand: string, home: CityId): void {
    const s = createGame(brand, home);
    s.branches.push(newBranch(s, home, "eatery", false));
    this.load(s);
    this.world.focusCity(home, 38);
    this.save();
    this.hud.dialog.choose("How to play", HOW_TO_PLAY, [{ label: "Let's cook", onChoose: () => { const b = s.branches[0]; if (b) this.hud.showBranch(b.id); } }]);
  }

  private run(command: (s: GameState) => CommandResult | void): void {
    const s = this.state;
    if (!s) return;
    const result = command(s);
    if (result && !result.ok) this.hud.toast(result.reason);
    else if (result?.message) this.hud.toast(result.message, "good");
    this.afterChange(s);
  }

  private afterChange(s: GameState): void {
    this.claimGoals(s);
    this.hud.render(true);
    this.syncWorld();
  }

  private claimGoals(s: GameState): void {
    for (const goal of claimGoals(s)) {
      if (goal.id === FINAL_GOAL_ID && !s.won) {
        s.won = true;
        this.hud.dialog.choose("Pambansang Kainan!", `${s.brand} now feeds the whole country, all ${citiesWithBranches(s)} cities, by ${formatGameDate(s.day)}. Company value: ${peso(companyValuation(s))}. Customers served: ${s.totals.customers.toLocaleString()}. Keep playing to build an empire.`, [{ label: "Keep going", onChoose: () => {} }]);
      }
    }
  }

  private syncWorld(): void {
    const s = this.state;
    if (s) this.world.sync(toWorldView(s, this.hud.highlightedCity(s), this.hud.infoView));
  }

  private advance(s: GameState, elapsed: number): void {
    if (this.dialogOpen || s.speed === 0) return;
    this.accumulated += elapsed * s.speed;
    for (let i = 0; i < MAX_DAYS_PER_FRAME && this.accumulated >= DAY_MS; i++) {
      this.accumulated -= DAY_MS;
      simulateDay(s, this.rng);
      const choice = rollEvent(s, this.rng);
      this.claimGoals(s);
      this.hudDirty = true;
      if (s.day % AUTOSAVE_EVERY_DAYS === 0) this.save();
      if (isBankrupt(s)) { this.bankrupt(s); return; }
      if (choice) {
        this.hud.dialog.choose(choice.title, choice.body, choice.options.map((o) => ({ label: o.label, onChoose: () => this.run((st) => o.apply(st, this.rng)) })));
        return;
      }
    }
  }

  private bankrupt(s: GameState): void {
    this.state = undefined;
    writeJson(SAVE_KEY, null);
    this.hud.dialog.choose("Bankrupt", `${s.brand} ran out of money on day ${s.day} in ${getCity(s.home).name}. The bank has taken the keys.`, [{ label: "Start a new company", onChoose: () => this.askNewGame(false) }]);
  }

  private frame(now: number): void {
    const elapsed = Math.min(1000, now - this.lastFrame);
    this.lastFrame = now;
    const s = this.state;
    if (s) {
      this.advance(s, elapsed);
      if (this.hudDirty && now - this.lastHudRender > HUD_REFRESH_MS) {
        this.hud.render();
        this.syncWorld();
        this.lastHudRender = now;
        this.hudDirty = false;
      }
    }
    this.hud.frame(now, Math.min(1, this.accumulated / DAY_MS));
    this.world.frame(now);
    requestAnimationFrame((t) => this.frame(t));
  }

  private save(): void {
    if (this.state) writeJson(SAVE_KEY, this.state);
  }
}
