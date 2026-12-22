import { DAY_SECONDS, HUD_REFRESH_MS, MAX_VISIBLE_DINERS, MAX_VISIBLE_WALKOUTS, LEGACY_SAVE_KEY, SAVE_KEY, DAY_KEY, DAY_SAVE_MS, BACKUP_COOLDOWN_MS, NEW_HOME } from "@/config/constants";
import { CloudSaves, POLICY, showGoogleButton, type CloudSave } from "@/features/cloud-save";
import type { CityId } from "@/features/game-data";
import { Hud, TUTORIAL_STEPS, actOneCard, calmFloor, dealsCard, gameOverCard, inspectionCard, requestBubble, summaryCard, trophyCard, type AyosAction, type View } from "@/features/hud";
import { isMoveLink, moveLink, readMoveLink } from "@/features/move-home";
import { MapScene } from "@/features/map-view";
import {
  ALL_CITIES, REQUEST_INFO, actOneComplete, addNews, autoPrep, claimGoals, claimTrophies, closeDay, createGame, franchiseUnlocked, lossOf, parseSave, planDay,
  planRequests, rollForecast, settleRequests, topProblem, addHosting, workingStoves, floorHelp, dateOf, rushAt, parseDayInProgress, serializeDay, dailyDeals, takeDeal,
  anchorAt, floorFor, movePiece, ownedFloorItems, pieceName, positionOf, settleFloor,
  type CommandResult, type Piece, type DayInProgress, type DayResult, type GameState, type Prep, type ServiceRequest, type Speed,
} from "@/features/restaurant";
import { AutoQuality, QUALITY, RestaurantScene, startingLevel, type DeviceInfo, type ArrangeEvent, type CrowdPlan, type DayResume, type HostEvent } from "@/features/restaurant-view";
import { REQUEST_LINES, pick } from "@/features/dialogue";
import { mathRng, type Rng } from "@/lib/rng";
import { Sound } from "@/lib/sound";
import { Ambience } from "@/lib/ambience";
import { readJson, writeJson } from "@/lib/storage";
import { loadGraphics, saveGraphics, type GraphicsSettings, type QualityChoice, type QualityLevel } from "@/lib/graphics-settings";

const HOW_TO_PLAY = `<h2>How to play</h2>
  <p><b>Every morning</b>, pick a special and how much food to cook.</p>
  <p><b>You run the floor.</b> Tap a waiting group, then a table that fits. Tap <b>Order</b>, then <b>Serve</b> when the plate is ready, then <b>Bill</b> to get paid, then <b>Clear</b>. Nobody helps until you hire them, and guests who wait too long leave without paying.</p>
  <p><b>During service</b>, bubbles pop up: complaints, spills, plates waiting, fires, VIPs. <b>Tap them before the ring runs out.</b></p>
  <p><b>After closing</b>, buy things in <b>Negosyo</b> to grow. Tap <b>Ayos</b> there to arrange tables, stoves and decor on the floor: fit more tables and you serve more people. Tap <b>Lista</b> for your next goal and tips on what to fix. Your dream: three Golden Spoons.</p>
  <p><b>Not sure why?</b> Tap any <b>?</b> on the morning card for today's numbers, and tap your <b>stars</b> to see what customers liked and what to fix.</p>`;
const TRACKS_OPEN = `<h2>Two trophy tracks are open!</h2>
  <p><b>Golden Spoons:</b> make this the best restaurant in the country. Tap <b>Spoons</b> to see what the inspector wants.</p>
  <p><b>Franchise:</b> tap <b>Map</b> and open branches across the Philippines. They send money home every day.</p>
  <p>Do both to become the <b>Pambansang Sukihan</b>.</p>`;

const WALKOUT_LINES = [
  "A group got tired of waiting and left.", "Ang haba ng pila! Some guests gave up.", "Hungry guests walked out of the line.",
  "Too slow at the door. They went next door.",
] as const;

/** What the browser tells us about the device, for Auto quality. */
function thisDevice(): DeviceInfo {
  const memory = (navigator as Navigator & { readonly deviceMemory?: number }).deviceMemory;
  return { touch: matchMedia("(pointer: coarse)").matches, cores: navigator.hardwareConcurrency || undefined, memory, gpu: gpuName() };
}

/** The graphics card's name, read from a throwaway WebGL context. */
function gpuName(): string | undefined {
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return undefined;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name: unknown = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return typeof name === "string" ? name : undefined;
}

/** Drawn inside the card, so it stays a quiet link above the buttons. */
const POLICY_LINK = '<button class="link-btn" data-option="0">What we save</button>';

/** The new address, when this is the copy at the old one. */
const newHome = NEW_HOME && new URL(NEW_HOME).origin !== location.origin ? NEW_HOME : undefined;

/** The restaurant kept on this device, if any. */
const localSave = (): GameState | undefined => parseSave(readJson(SAVE_KEY)) ?? parseSave(readJson(LEGACY_SAVE_KEY));

function clearLocalSave(): void {
  for (const key of [SAVE_KEY, LEGACY_SAVE_KEY, DAY_KEY]) writeJson(key, null);
}

/** Marks that the "two tracks are open" card was shown. */
const TRACKS_SEEN = "tracks-open-seen";

/** Owns the game state and the business day, and connects the rules, the two 3D scenes and the HUD. */
export class GameController {
  private state?: GameState;
  private readonly scene: RestaurantScene;
  private map?: MapScene;
  private readonly hud: Hud;
  private readonly sound: Sound;
  private readonly worldRoot: HTMLElement;
  private graphics: GraphicsSettings = loadGraphics();
  private quality: QualityLevel;
  /** Watches the frame rate while the player leaves graphics on Auto. */
  private auto?: AutoQuality;
  private today?: DayResult;
  private dayClock = 0;
  private paidToday = 0;
  private dialogOpen = false;
  /** Ayos mode: the game pauses while the player rearranges, with at most one piece in hand. */
  private arranging?: { selected?: Piece; note?: string };
  private lastFrame = performance.now();
  private lastHud = 0;
  private hudDirty = true;
  private lastStatus = 0;
  /** Today's live requests: waiting to pop, on screen (with seconds left), and the ones handled. */
  private requests: ServiceRequest[] = [];
  private live = new Map<number, { left: number; el: HTMLElement }>();
  private handled = new Set<number>();
  private missed = new Set<number>();
  /** Requests that actually popped up; ones that never got a turn on screen don't count against you. */
  private shown = new Set<number>();
  private lastWalkoutToast = 0;
  private readonly ambience: Ambience;
  private rush?: "lunch" | "dinner";
  private lastAmbience = 0;
  private lastDaySave = 0;
  private readonly cloud = new CloudSaves(() => this.hud.menu.setCloud(this.cloudMenu()));
  /** The cloud's answer, waiting for a moment with no dialog open. */
  private cloudReply?: { readonly save: CloudSave | undefined };
  private lastBackup = -Infinity;
  /** A restaurant that just arrived from the old address, waiting for a moment with no dialog open. */
  private movedIn?: GameState;

  constructor(worldRoot: HTMLElement, hudRoot: HTMLElement, private readonly rng: Rng = mathRng) {
    this.worldRoot = worldRoot;
    this.sound = new Sound(false);
    this.quality = this.startQuality();
    this.ambience = new Ambience(this.sound);
    this.scene = new RestaurantScene(worldRoot, rng, { onPaid: (amount, inspector) => this.onPaid(amount, inspector), onHost: (e) => this.onHost(e), onArrange: (e) => this.onArrange(e) }, this.quality);
    this.hud = new Hud(hudRoot, {
      state: () => this.state,
      run: (cmd) => this.run(cmd),
      setSpeed: (speed) => this.setSpeed(speed),
      setView: (view) => this.setView(view),
      focusCity: (id) => this.map?.focusCity(id),
      setMuted: (muted) => { if (this.state) this.state.muted = muted; this.sound.setMuted(muted); this.hud.render(true, this.paidToday); },
      requestNewGame: () => this.confirmNewGame(),
      openMenu: () => this.openMenu(),
      onDialogChange: (open) => { this.dialogOpen = open; },
      dayRunning: () => !!this.today,
      arrange: (a) => this.arrange(a),
      tutorialChanged: () => { this.scene.setCalm(calmFloor(this.state?.tutorial)); this.save(); },
    });
    this.scene.setBubble(this.hud.bubble);
    addEventListener("visibilitychange", () => { if (document.hidden) this.saveOnLeaving(); });
    addEventListener("pagehide", () => this.saveOnLeaving());
    window.claude?.hot?.snapshot(() => this.state);
  }

  start(hotData: unknown): void {
    // A hot reload drops you straight back into the game; a real visit starts at the title screen.
    const hot = parseSave(hotData);
    if (hot) this.load(hot, false);
    else this.showTitle();
    requestAnimationFrame((t) => this.frame(t));
    if (newHome) return this.offerMove(newHome);
    void this.receiveMove().then(() => this.cloud.connect()).then(() => this.checkCloud());
  }

  /** The title screen before any game is loaded. */
  private showTitle(): void {
    const saved = localSave();
    this.hud.menu.show({
      save: saved && menuSave(saved),
      inGame: false,
      onContinue: () => { if (saved) this.load(saved, false); },
      onNewGame: () => (saved ? this.confirmNewGame() : this.hud.dialog.newGame((brand) => this.begin(brand), true)),
      onHowToPlay: () => this.showHowToPlay(),
      graphics: this.graphicsMenu(),
      cloud: this.cloudMenu(),
    });
  }

  // ---------- moving from the old address ----------

  private offerMove(home: string): void {
    this.hud.dialog.choose("Sukihan has a new home!", "Bring your restaurant along in one tap. A copy stays here too, just in case.", [
      { label: localSave() ? "Move my restaurant" : "Go to the new Sukihan", onChoose: () => void this.moveTo(home) },
      { label: "Not now", onChoose: () => {} },
    ]);
  }

  private async moveTo(home: string): Promise<void> {
    this.save();
    const s = this.state ?? localSave();
    try { location.assign(s ? await moveLink(home, s) : home); }
    catch { this.hud.toast("Couldn't pack up your restaurant. It's still safe here. Try updating your browser."); }
  }

  private async receiveMove(): Promise<void> {
    if (!isMoveLink(location.hash)) return;
    const arrived = await readMoveLink(location.hash);
    // Out of the address bar, so a reload or a shared link doesn't bring it in again.
    history.replaceState(null, "", location.pathname + location.search);
    if (arrived) this.movedIn = arrived;
    else this.hud.toast("That link didn't work. Your restaurant is still at the old address.");
  }

  private settleMove(arrived: GameState): void {
    const local = this.state ?? localSave();
    const moveIn = () => { this.switchTo(arrived); this.hud.toast(`${arrived.brand} has moved in!`, "good"); };
    if (!local) return moveIn();
    if (JSON.stringify(local) === JSON.stringify(arrived)) return;
    this.hud.dialog.choose("Which restaurant?", "Pick one to keep playing. It replaces the other here.", [
      { label: `Keep: ${local.brand}, day ${local.day + 1}`, onChoose: () => {} },
      { label: `Move in: ${arrived.brand}, day ${arrived.day + 1}`, onChoose: moveIn },
    ]);
  }

  // ---------- cloud saves ----------

  private cloudMenu() {
    if (newHome) return { label: "Move to the new Sukihan", value: "Go", onOpen: () => void this.moveTo(newHome) };
    const status = this.cloud.status;
    if (status.kind === "off") return undefined;
    const onOpen = () => this.openCloud();
    const day = status.kind === "signed-in" ? status.backedUpDay : undefined;
    return { label: "Cloud save", value: status.kind === "guest" ? "Off" : day === undefined ? "On" : `Day ${day + 1}`, onOpen };
  }

  /** Asks the cloud what it has. The answer is acted on between dialogs, so it never interrupts a choice. */
  private async checkCloud(): Promise<void> {
    if (this.cloud.status.kind !== "signed-in") return;
    const save = await this.cloud.fetch();
    if (save !== "failed") this.cloudReply = { save };
  }

  private settleCloud(cloud: CloudSave | undefined): void {
    const local = this.state ?? localSave();
    const decision = this.cloud.decide(!!local, cloud);
    if (decision === "nothing") return;
    if (decision === "upload") return void this.backUp();
    if (decision === "keep-playing") { if (local && this.cloud.isDue(local)) void this.backUp(); return; }
    const theirs = parseSave(cloud?.saves[0]?.save);
    if (!cloud || !theirs) return this.hud.toast("Your cloud save needs a newer version of the game. Reload to update.");
    const takeCloud = () => { this.cloud.adopt(cloud.version, theirs); this.switchTo(theirs); };
    if (!local) return takeCloud();
    if (JSON.stringify(local) === JSON.stringify(theirs)) return this.cloud.adopt(cloud.version, theirs);
    const keepLocal = () => { this.cloud.adopt(cloud.version); void this.backUp(); };
    const options = [
      { label: `Cloud: ${theirs.brand}, day ${theirs.day + 1}`, onChoose: takeCloud },
      { label: `This device: ${local.brand}, day ${local.day + 1}`, onChoose: keepLocal },
    ];
    this.hud.dialog.choose("Which restaurant?", "Pick one to keep playing. It replaces the other.", local.day > theirs.day ? options.toReversed() : options);
  }

  /** Puts another save on this device and carries on from it. */
  private switchTo(s: GameState): void {
    const playing = !!this.state;
    if (this.arranging) this.arrange({ kind: "done" });
    this.abandonDay();
    this.state = undefined;
    writeJson(SAVE_KEY, s);
    writeJson(DAY_KEY, null);
    if (playing) this.load(s, false);
    else this.showTitle();
  }

  private async backUp(): Promise<ReturnType<CloudSaves["backUp"]>> {
    const s = this.state ?? localSave();
    if (!s) return "failed";
    const result = await this.cloud.backUp(s);
    if (result === "conflict") await this.checkCloud();
    return result;
  }

  private openCloud(): void {
    const status = this.cloud.status;
    if (status.kind === "guest") return this.offerSignIn(status.googleClientId, status.devLogin);
    if (status.kind === "off") return;
    const day = status.backedUpDay;
    this.hud.dialog.card(`<h2>Cloud save</h2><div class="ledger"><span>Last backup</span><b>${day === undefined ? "None yet" : `Day ${day + 1}`}</b></div>${POLICY_LINK}`, [
      { label: "What we save", onChoose: () => this.showPolicy() },
      { label: "Back up now", onChoose: () => void this.backUpNow() },
      { label: "Sign out", onChoose: () => this.confirmSignOut() },
      { label: "Close", onChoose: () => {} },
    ], 1);
  }

  private showPolicy(): void {
    this.hud.dialog.card(POLICY, [
      { label: "Back", onChoose: () => this.openCloud() },
      ...(this.cloud.status.kind === "signed-in" ? [
        { label: "Older saves", onChoose: () => void this.showOlderSaves() },
        { label: "Delete my cloud data", onChoose: () => this.confirmDeleteAccount() },
      ] : []),
    ]);
  }

  private offerSignIn(googleClientId: string, devLogin: boolean): void {
    this.hud.dialog.card(`<h2>Cloud save</h2><p>Keep your restaurant safe and play it on any device.</p><div class="google-button" id="google-button"></div>${POLICY_LINK}`, [
      { label: "What we save", onChoose: () => this.showPolicy() },
      ...(devLogin ? [{ label: "Test sign-in", onChoose: () => void this.signIn() }] : []),
      { label: "Not now", onChoose: () => {} },
    ], 1);
    const el = document.getElementById("google-button");
    if (!el || !googleClientId) return;
    showGoogleButton(el, googleClientId, (credential) => { this.hud.dialog.close(); void this.signIn(credential); })
      .catch(() => { el.textContent = "Google sign-in couldn't load. Check your connection and try again."; });
  }

  private async signIn(credential?: string): Promise<void> {
    if (!(await this.cloud.signIn(credential))) return this.hud.toast("Couldn't sign you in. Your progress is still on this device.");
    this.hud.toast("Signed in. Your progress will be backed up.", "good");
    await this.checkCloud();
  }

  private async backUpNow(): Promise<void> {
    if (!(this.state ?? localSave())) return this.hud.toast("There's no restaurant to back up yet.");
    if (performance.now() - this.lastBackup < BACKUP_COOLDOWN_MS) return this.hud.toast("Backed up a moment ago.", "good");
    const result = await this.backUp();
    if (result === "saved") { this.lastBackup = performance.now(); this.hud.toast("Backed up.", "good"); }
    if (result === "failed") this.hud.toast("Couldn't reach the cloud. Your progress is still on this device.");
  }

  private async showOlderSaves(): Promise<void> {
    const cloud = await this.cloud.fetch();
    if (cloud === "failed") return this.hud.toast("Couldn't reach the cloud. Try again later.");
    const saves = (cloud?.saves ?? []).flatMap(({ save, savedAt }) => { const state = parseSave(save); return state ? [{ state, savedAt }] : []; });
    if (!cloud || !saves.length) return this.hud.toast("Nothing is backed up yet.");
    const when = (at: number) => new Date(at).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" });
    this.hud.dialog.choose("Go back to an older save?", "This replaces the restaurant on this device.", [
      { label: "Keep playing", onChoose: () => {} },
      ...saves.map(({ state, savedAt }) => ({
        label: `${state.brand}, day ${state.day + 1} (${when(savedAt)})`,
        onChoose: () => { this.cloud.adopt(cloud.version); this.switchTo(state); },
      })),
    ]);
  }

  private confirmSignOut(): void {
    this.hud.dialog.choose("Sign out?", "Your restaurant is backed up, then removed from this device. Sign in to get it back.", [
      { label: "Sign out", onChoose: () => void this.signOut() },
      { label: "Stay signed in", onChoose: () => {} },
    ]);
  }

  private async signOut(): Promise<void> {
    const hasSave = !!(this.state ?? localSave());
    const result = hasSave ? await this.backUp() : "saved";
    if (result === "conflict") return;
    if (result !== "saved" || !(await this.cloud.signOut())) return this.hud.toast("Couldn't back up, so you're still signed in. Try again later.");
    if (this.arranging) this.arrange({ kind: "done" });
    this.abandonDay();
    this.state = undefined;
    clearLocalSave();
    this.showTitle();
  }

  private confirmDeleteAccount(): void {
    this.hud.dialog.choose("Delete your cloud data?", "Your cloud saves are gone for good. The restaurant on this device stays.", [
      { label: "Keep it", onChoose: () => {} },
      { label: "Delete for good", onChoose: () => void this.deleteAccount() },
    ]);
  }

  private async deleteAccount(): Promise<void> {
    if (await this.cloud.deleteAccount()) this.hud.toast("Your cloud data is deleted.", "good");
    else this.hud.toast("Couldn't delete it. Try again later.");
  }

  // ---------- graphics ----------

  private graphicsMenu() {
    return { choice: this.graphics.choice, level: this.quality, onChoose: (c: QualityChoice) => this.chooseGraphics(c) };
  }

  /** The level to draw at for the saved choice; on Auto it also starts watching the frame rate. */
  private startQuality(): QualityLevel {
    const { choice, autoLevel } = this.graphics;
    if (choice !== "auto") { this.auto = undefined; return choice; }
    this.auto = new AutoQuality(autoLevel ?? startingLevel(thisDevice()));
    return this.auto.level;
  }

  /** Picking Auto again forgets where it ended up last time and starts fresh. */
  private chooseGraphics(choice: QualityChoice): void {
    this.graphics = { choice };
    saveGraphics(this.graphics);
    this.applyQuality(this.startQuality());
  }

  private applyQuality(level: QualityLevel): void {
    this.quality = level;
    this.scene.setQuality(level);
    this.map?.setQuality(QUALITY[level]);
    this.hud.menu.setGraphicsLevel(level);
  }

  /** On Auto, a game that stays slow steps down a level, and remembers it for next time. */
  private watchFrameRate(frameMs: number): void {
    const lower = this.auto?.sample(frameMs);
    if (!lower) return;
    this.graphics = { choice: "auto", autoLevel: lower };
    saveGraphics(this.graphics);
    this.applyQuality(lower);
  }

  /** The menu over a running game: the game pauses until you resume. */
  private openMenu(): void {
    const s = this.state;
    if (!s || this.hud.menu.isOpen) return;
    this.hud.menu.show({
      save: menuSave(s),
      inGame: true,
      onContinue: () => {},
      onNewGame: () => this.confirmNewGame(),
      onHowToPlay: () => this.showHowToPlay(),
      graphics: this.graphicsMenu(),
      cloud: this.cloudMenu(),
      settings: {
        muted: s.muted,
        onSound: (on) => { s.muted = !on; this.sound.setMuted(!on); this.save(); },
        tutorial: s.tutorial !== undefined,
        onTutorial: (on) => {
          if (!on) return this.hud.skipTutorial();
          // The walkthrough starts from the next morning card.
          s.tutorial = 0;
          this.save();
          this.hud.toast("The tutorial starts tomorrow morning.", "good");
        },
      },
    });
  }

  private showHowToPlay(): void {
    this.hud.dialog.card(HOW_TO_PLAY, [{ label: "Back", onChoose: () => {} }]);
  }

  private begin(brand: string): void {
    this.abandonDay();
    this.hud.menu.close();
    const s = createGame(brand);
    addNews(s, `${brand} opens its first stall. Kain tayo!`, "good");
    this.load(s, true);
  }

  private load(s: GameState, fresh: boolean): void {
    this.hud.menu.close();
    this.state = s;
    if (s.marketStock === 0) rollForecast(s, this.rng);
    this.sound.setMuted(s.muted);
    this.scene.setSpeed(s.speed);
    this.claimGoals(s, false);
    this.scene.sync(s);
    this.hud.setProblem(topProblem(s, s.history.at(-1)));
    this.hud.render(true);
    const inProgress = fresh ? undefined : parseDayInProgress(readJson(DAY_KEY), s);
    // New players pick: walk through the first day, or jump straight in.
    if (fresh) this.hud.dialog.card(HOW_TO_PLAY, [
      { label: "Show me how", onChoose: () => this.openDay() },
      { label: "I know how to play", onChoose: () => { s.tutorial = undefined; this.openDay(); } },
    ]);
    else if (inProgress) this.resumeDay(inProgress);
    else this.openDay();
    this.save();
  }

  private confirmNewGame(): void {
    this.hud.dialog.choose("Start over?", "This closes your restaurant and all branches for good, and starts a new stall.", [
      { label: "Yes, start over", onChoose: () => this.hud.dialog.newGame((brand) => this.begin(brand), true) },
      { label: "Keep playing", onChoose: () => {} },
    ]);
  }

  /** Drops a day in progress without booking it, so a new game starts clean. */
  private abandonDay(): void {
    if (!this.today) return;
    this.scene.closeUp();
    for (const id of [...this.live.keys()]) this.missRequest(id, false);
    this.requests = [];
    this.today = undefined;
    this.hud.setFloorStatus(undefined, "morning");
    this.dayClock = 0;
    this.paidToday = 0;
    this.hud.setServiceMode(false);
  }

  private setView(view: View): void {
    if (view === "map" && !this.map) this.map = new MapScene(this.worldRoot, { onSelectCity: (id) => this.selectCity(id) }, QUALITY[this.quality]);
    this.scene.setActive(view === "restaurant");
    this.map?.setActive(view === "map");
    this.syncMap();
  }

  private selectCity(id: CityId | undefined): void {
    this.hud.selectCity(id);
    if (id) { this.map?.focusCity(id); this.sound.play("tap"); }
    this.syncMap();
  }

  private syncMap(): void {
    if (this.state && this.map) this.map.sync(this.state, this.hud.selectedCity);
  }

  /** The morning: the prep card (or the automatic plan), then the doors open. */
  private openDay(): void {
    this.hud.setFloorStatus(undefined, "morning");
    const s = this.state;
    if (!s) return;
    this.scene.sync(s);
    if (s.autoPrep) {
      const prep = autoPrep(s);
      this.hud.toast(`Auto-prepped ${prep.plates} plates from the ${prep.market === "palengke" ? "palengke" : "supplier"}.`, "good");
      this.startService(prep);
    } else this.hud.morningPrep(s, (prep) => this.startService(prep));
  }

  /** Plans the business day from the morning prep and sends the crowd in. */
  private startService(prep: Prep): void {
    const s = this.state;
    if (!s) return;
    const day = planDay(s, this.rng, prep);
    this.runDay(s, day, planRequests(s, day, this.rng));
    this.save();
  }

  /** Picks a day back up after a reload: same plan, same clock, same money already paid. */
  private resumeDay(d: DayInProgress): void {
    const s = this.state;
    if (!s) return;
    this.runDay(s, d.plan, [...d.requests], { clock: d.clock, stats: d.hosting }, { paid: d.paid, handled: new Set(d.handled), missed: new Set(d.missed) });
    this.hud.toast("Welcome back! Picked up the day where you left off.", "good");
  }

  private runDay(s: GameState, day: DayResult, requests: ServiceRequest[], resume?: DayResume, carried?: { paid: number; handled: Set<number>; missed: Set<number> }): void {
    this.today = day;
    this.requests = requests;
    this.handled = carried?.handled ?? new Set();
    this.missed = carried?.missed ?? new Set();
    // Requests still on screen at a reload are neither, so they pop up again.
    this.shown = new Set([...this.handled, ...this.missed]);
    this.scene.clearRequests();
    this.live.clear();
    this.scene.sync(s, day.chefsOff.map((c) => c.id));
    this.hud.setServiceMode(true);
    this.scene.setCalm(calmFloor(s.tutorial));
    this.hud.setTutorPlace("floor");
    this.dayClock = resume?.clock ?? 0;
    this.paidToday = carried?.paid ?? 0;
    this.lastDaySave = performance.now();
    const visible = Math.min(day.served, MAX_VISIBLE_DINERS);
    const crowd: CrowdPlan = {
      served: visible,
      lost: Math.min(day.lost, MAX_VISIBLE_WALKOUTS),
      billEach: visible ? day.revenue / visible : 0,
      happyChance: Math.min(0.95, Math.max(0.1, (day.ratingAfter - 1.5) / 3)),
      dayLength: DAY_SECONDS,
      // Only people you've hired help on the floor; you're always fastest.
      help: floorHelp(s),
      menu: s.dishes,
      kind: dateOf(day.day).kind,
      special: day.special,
      // More stoves, better gear and rested chefs cook each table's order faster.
      cookSeconds: (DAY_SECONDS / 180) * Math.max(3, 13 - workingStoves(s) * 1.6 - s.gearLevel * 1.2) * floorHelp(s).cook,
      inspector: day.inspection ? { pleased: day.inspection.passed } : undefined,
    };
    if (!resume && day.inspection) this.hud.toast("A mysterious guest in a trench coat just walked in…", "good");
    if (!resume && day.mishap?.kind === "typhoon") this.hud.toast(`Typhoon ${day.mishap.name}! Most people are staying home today.`);
    this.scene.startDay(crowd, Math.min(1, day.served / 60), day.mishap?.kind === "typhoon", resume);
    this.hudDirty = true;
  }

  private closeDayAndReport(): void {
    const s = this.state, day = this.today;
    if (!s || !day) return;
    this.onPaid(this.scene.closeUp(), false);
    for (const id of [...this.live.keys()]) this.missRequest(id, false);
    const service = addHosting(settleRequests(s, day, this.requests.filter((r) => this.shown.has(r.id)), this.handled), this.scene.hostStats, day);
    this.requests = [];
    this.hud.setServiceMode(false);
    this.hud.setTutorPlace(undefined);
    // With summaries switched off there's no card for the stars step, so it steps aside.
    if (s.skipSummaries && s.tutorial !== undefined && TUTORIAL_STEPS[s.tutorial]?.place === "summary") this.hud.tutorEvent("next");
    const actOneBefore = actOneComplete(s);
    const booked = closeDay(s, day, this.paidToday, service);
    rollForecast(s, this.rng);
    this.today = undefined;
    this.hud.setFloorStatus(undefined, "night");
    const loss = lossOf(s);
    if (loss) return this.gameOver(s, loss.title, loss.line);
    this.claimGoals(s, true);
    const problem = topProblem(s, booked);
    this.hud.setProblem(problem);
    this.scene.sync(s);
    this.syncMap();
    this.hud.render(true);
    this.save();
    if (this.cloud.isDue(s)) void this.backUp();

    // Big moments come one after another, then the usual summary.
    const cards: Array<(next: () => void) => void> = [];
    if (booked.inspection) {
      const i = booked.inspection;
      cards.push((next) => {
        this.sound.play("drumroll");
        setTimeout(() => this.sound.play(i.passed ? "fanfare" : "fail"), 1100);
        if (i.passed) setTimeout(() => this.hud.celebrate(), 1100);
        this.hud.dialog.card(inspectionCard(i), [{ label: i.passed ? "Sarap!" : "We'll get them next time", onChoose: next }]);
      });
    }
    for (const t of claimTrophies(s, ALL_CITIES)) {
      cards.push((next) => {
        this.sound.play("fanfare");
        this.hud.celebrate();
        this.hud.dialog.card(trophyCard(t, s.brand, s.day), [{ label: "Kain tayo!", onChoose: next }]);
      });
    }
    if (franchiseUnlocked(s) && !s.trophies.includes(TRACKS_SEEN)) {
      s.trophies = [...s.trophies, TRACKS_SEEN];
      cards.push((next) => this.hud.dialog.card(TRACKS_OPEN, [{ label: "Let's go", onChoose: next }]));
    }
    if (!actOneBefore && actOneComplete(s)) {
      cards.push((next) => { this.hud.celebrate(); this.hud.dialog.card(actOneCard(s.brand, s.day), [{ label: "Keep cooking", onChoose: next }]); });
    }
    if (!s.skipSummaries) cards.push((next) => this.showSummary(booked, next));
    cards.push((next) => this.offerDeals(s, next));
    const run = (i: number) => { const c = cards[i]; if (c) c(() => run(i + 1)); else this.openDay(); };
    run(0);
  }

  /** The restaurant closes for good: show what the player built, clear the save, offer a fresh start. */
  private gameOver(s: GameState, title: string, line: string): void {
    this.state = undefined;
    clearLocalSave();
    void this.cloud.deleteSave();
    this.sound.play("fail");
    this.hud.setProblem(undefined);
    this.hud.dialog.card(gameOverCard(s, title, line), [
      { label: "Back to the main menu", onChoose: () => this.showTitle() },
    ]);
  }

  private showSummary(day: DayResult, next: () => void): void {
    const problem = topProblem(this.state ?? createGame("x"), day);
    const leave = (then: () => void) => () => { this.hud.setTutorPlace(undefined); then(); };
    this.hud.dialog.card(summaryCard(day, problem) + `<label class="skip"><input type="checkbox" id="skip-summaries"> Skip these from now on</label>`, [
      { label: "Open tomorrow", onChoose: leave(next) },
      ...(problem?.fix.kind === "shop" ? [{ label: "Shop first", onChoose: leave(() => { const f = problem.fix; next(); if (f.kind === "shop") this.hud.openShop(f.tab, f.item); }) }] : []),
    ]);
    this.hud.setTutorPlace("summary");
    const skip = document.getElementById("skip-summaries");
    skip?.addEventListener("change", () => { if (this.state && skip instanceof HTMLInputElement) this.state.skipSummaries = skip.checked; });
  }

  /** Pick 1 of 3: tonight's Suki deals, if the player can pay for at least one. A choice, so it shows even with summaries off. */
  private offerDeals(s: GameState, next: () => void): void {
    const deals = dailyDeals(s);
    const affordable = deals.filter((d) => d.price <= s.cash);
    if (!affordable.length) return next();
    this.hud.dialog.card(dealsCard(s, deals), [
      ...affordable.map((d) => ({ label: `${d.item.name} · ₱${d.price.toLocaleString("en-PH")}`, onChoose: () => { this.run((g) => takeDeal(g, d.item.key)); next(); } })),
      { label: "Not today", onChoose: next },
    ], affordable.length);
  }

  private claimGoals(s: GameState, loud: boolean): void {
    const done = claimGoals(s);
    for (const g of done) this.hud.toast(`Goal done: ${g.title}! +₱${g.reward.toLocaleString("en-PH")}`, "good");
    if (done.length && loud) { this.sound.play("goal"); this.hud.celebrate(); }
  }

  private onPaid(amount: number, inspector: boolean): void {
    const s = this.state;
    if (!s || amount <= 0) return;
    s.cash += amount;
    this.paidToday += amount;
    if (!inspector) this.sound.play("coin");
    this.hud.updateCash(s.cash, this.paidToday, amount);
  }

  private run(command: (s: GameState) => CommandResult | void): void {
    const s = this.state;
    if (!s) return;
    const stageBefore = s.stage, branchesBefore = s.franchises.length;
    const before = { tables: s.tables, stoves: s.stoves, items: ownedFloorItems(s) };
    const result = command(s);
    if (result && !result.ok) { this.hud.toast(result.reason); this.sound.play("fail"); }
    else if (result?.message) { this.hud.toast(result.message, "good"); this.sound.play("buy"); }
    if (s.stage > stageBefore || s.franchises.length > branchesBefore) this.hud.celebrate();
    this.claimGoals(s, true);
    this.scene.sync(s);
    this.syncMap();
    this.hud.render(true, this.paidToday);
    // Something new for the floor: let the player place it right away.
    if (result?.ok && s.stage === stageBefore) {
      const fresh: Piece | undefined = s.tables > before.tables ? { kind: "table", index: s.tables - 1 }
        : s.stoves > before.stoves ? { kind: "stove", index: s.stoves - 1 }
        : ownedFloorItems(s).filter((id) => !before.items.includes(id)).map((id): Piece => ({ kind: "item", id }))[0];
      if (fresh) this.openArrange(fresh, `Your new ${pieceName(fresh).replace(/ \d+$/, "").toLowerCase()} is here. Move it, or tap Done.`);
    }
  }

  // ---------- Ayos: arranging the floor ----------

  private arrange(action: AyosAction): void {
    const s = this.state;
    if (!s) return;
    switch (action.kind) {
      case "open": return this.openArrange();
      case "done":
        this.arranging = undefined;
        this.scene.setArranging(undefined);
        this.hud.setArranging(undefined);
        this.save();
        return;
      case "reset":
        if (this.lockedPieces().length) { this.hud.toast("Guests are seated. Reset when they've gone."); return; }
        s.floor = undefined;
        settleFloor(s);
        this.scene.sync(s);
        return this.refreshArrange();
      case "nudge": {
        const piece = this.arranging?.selected;
        const at = piece && positionOf(floorFor(s), piece);
        if (piece && at) this.tryMove(piece, { c: at.c + action.dc, r: at.r + action.dr });
        return;
      }
    }
  }

  private onArrange(e: ArrangeEvent): void {
    const s = this.state, a = this.arranging;
    if (!s || !a) return;
    if (e.kind === "tile") { if (a.selected) this.tryMove(a.selected, anchorAt(s.stage, a.selected, e.cell)); return; }
    const same = a.selected && JSON.stringify(a.selected) === JSON.stringify(e.piece);
    a.selected = same ? undefined : e.piece;
    a.note = undefined;
    this.sound.play("tap");
    this.refreshArrange();
  }

  private openArrange(selected?: Piece, note?: string): void {
    const s = this.state;
    if (!s) return;
    settleFloor(s);
    this.arranging = { selected, note };
    this.refreshArrange();
  }

  /** Tables with guests can't be picked up mid-service. */
  private lockedPieces(): Piece[] {
    return this.today ? this.scene.tablesInUse.map((index): Piece => ({ kind: "table", index })) : [];
  }

  private tryMove(piece: Piece, at: { c: number; r: number }): void {
    const s = this.state;
    if (!s) return;
    const moved = movePiece(floorFor(s), piece, at);
    if (!moved.ok) {
      this.hud.toast(moved.reason);
      this.scene.flashBadSpot(piece, at);
      this.sound.play("fail");
      return;
    }
    s.floor = moved.plan;
    if (this.arranging) this.arranging.note = undefined;
    this.scene.sync(s);
    this.refreshArrange();
  }

  private refreshArrange(): void {
    const s = this.state, a = this.arranging;
    if (!s || !a) return;
    const locked = this.lockedPieces();
    if (a.selected && locked.some((p) => JSON.stringify(p) === JSON.stringify(a.selected))) a.selected = undefined;
    this.scene.setArranging({ plan: floorFor(s), selected: a.selected, locked });
    this.hud.setArranging({ holding: a.selected && pieceName(a.selected), note: a.note });
  }

  private setSpeed(speed: Speed): void {
    if (this.state) this.state.speed = speed;
    this.scene.setSpeed(speed);
    if (speed === 2) this.hud.toast("Fast: guests lose patience twice as quick, and your staff can't keep up. Stay sharp!");
    this.hud.render(true, this.paidToday);
  }

  private frame(now: number): void {
    if (this.movedIn && !this.hud.dialog.isOpen) {
      const arrived = this.movedIn;
      this.movedIn = undefined;
      this.settleMove(arrived);
    } else if (this.cloudReply && !this.hud.dialog.isOpen) {
      const { save } = this.cloudReply;
      this.cloudReply = undefined;
      this.settleCloud(save);
    }
    this.watchFrameRate(now - this.lastFrame);
    const realDt = Math.min(0.1, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    const s = this.state;
    const running = !!s && !!this.today && !this.dialogOpen && !this.arranging;
    if (!s) { this.scene.frame(now, 0, 0); this.map?.frame(now); requestAnimationFrame((t) => this.frame(t)); return; }
    const gameDt = running && s ? realDt * s.speed : 0;
    if (running) {
      this.dayClock += gameDt;
      this.tickRequests(realDt);
      if (this.dayClock >= DAY_SECONDS) this.closeDayAndReport();
      else if (now - this.lastDaySave > DAY_SAVE_MS) { this.lastDaySave = now; this.save(); }
    }
    // The status line follows the floor live, a few times a second.
    if (this.today && now - this.lastStatus > 250) {
      this.lastStatus = now;
      this.hud.setFloorStatus(this.scene.floorStatus);
    }
    if (this.hudDirty && now - this.lastHud > HUD_REFRESH_MS) {
      this.hud.render(false, this.paidToday);
      this.lastHud = now;
      this.hudDirty = false;
    }
    const progress = Math.min(1, this.dayClock / DAY_SECONDS);
    this.hud.frame(progress);
    this.updateRush(progress);
    if (now - this.lastAmbience > 150) {
      this.lastAmbience = now;
      this.ambience.update({ open: !!this.today && this.hud.currentView === "restaurant", busy: this.scene.busyFraction, progress, rain: this.today?.mishap?.kind === "typhoon" });
    }
    this.scene.frame(now, gameDt, progress);
    this.map?.frame(now);
    requestAnimationFrame((t) => this.frame(t));
  }

  /** Rings the kitchen bell when a lunch or dinner rush starts, and shows the badge by the clock. */
  private updateRush(progress: number): void {
    const rush = this.today ? rushAt(progress) : undefined;
    if (rush === this.rush) return;
    this.rush = rush;
    this.hud.setRush(rush);
    if (!rush || !this.today) return;
    this.sound.play("bell");
    const weekend = dateOf(this.today.day).kind === "weekend";
    this.hud.toast(rush === "lunch"
      ? (weekend ? "Lunch rush! Families are coming in." : "Lunch rush! The office crowd is here.")
      : (weekend ? "Dinner rush! Weekend barkadas and families, get ready!" : "Dinner rush! Everyone's off work and hungry."), "good");
  }

  // ---------- live requests ----------

  /** Pops requests when their time comes and counts down the ones on screen. Timers stop while paused. */
  private tickRequests(realDt: number): void {
    const progress = this.dayClock / DAY_SECONDS;
    for (const r of this.requests) {
      if (r.at > progress || this.shown.has(r.id)) continue;
      // Phones show fewer bubbles at once; the rest wait for a free spot.
      if (this.live.size >= (innerWidth < 600 ? 2 : 4)) break;
      this.shown.add(r.id);
      const el = requestBubble(r);
      el.addEventListener("click", (e) => { e.stopPropagation(); this.handleRequest(r.id); });
      this.scene.addRequest(r.id, r.kind, el);
      this.live.set(r.id, { left: REQUEST_INFO[r.kind].seconds, el });
      this.sound.play(REQUEST_INFO[r.kind].good ? "tap" : "grumble");
    }
    for (const [id, l] of this.live) {
      const r = this.requests.find((x) => x.id === id);
      if (!r) continue;
      l.left -= realDt;
      l.el.style.setProperty("--left", String(Math.max(0, l.left / REQUEST_INFO[r.kind].seconds)));
      if (l.left <= 0) this.missRequest(id, true);
    }
  }

  private onHost(e: HostEvent): void {
    const sounds: Record<HostEvent, Parameters<Sound["play"]>[0]> = { select: "tap", seat: "buy", order: "tap", ready: "tap", serve: "buy", clear: "coin", wrong: "fail", walkout: "grumble", bill: "tap", paid: "coin" };
    this.sound.play(sounds[e]);
    // The tutorial follows what the player does at the tables (staff actions don't count).
    if (e === "select" || e === "seat" || e === "order" || e === "serve" || e === "paid" || e === "clear") this.hud.tutorEvent(e);
    // One walkout toast at a time is enough; the summary has the total.
    if (e === "walkout" && performance.now() - this.lastWalkoutToast > 8000) {
      this.lastWalkoutToast = performance.now();
      this.hud.toast(pick("walkout", WALKOUT_LINES));
    }
  }

  private handleRequest(id: number): void {
    const r = this.requests.find((x) => x.id === id);
    if (!r || !this.live.has(id)) return;
    this.handled.add(id);
    this.live.delete(id);
    this.scene.removeRequest(id);
    this.sound.play(r.kind === "tip" || r.kind === "vip" ? "coin" : "buy");
    this.hud.toast(pick(`handled-${r.kind}`, REQUEST_LINES.handled[r.kind]), "good");
  }

  private missRequest(id: number, loud: boolean): void {
    const r = this.requests.find((x) => x.id === id);
    this.live.delete(id);
    this.scene.removeRequest(id);
    if (!r) return;
    this.missed.add(id);
    if (loud) { this.hud.toast(pick(`missed-${r.kind}`, REQUEST_LINES.missed[r.kind])); this.sound.play("fail"); }
  }

  /** Closing or hiding the page: also sends up a finished day the cloud doesn't have. The browser may cut this short. */
  private saveOnLeaving(): void {
    this.save();
    if (this.state && this.cloud.isDueOnLeaving(this.state)) void this.cloud.backUp(this.state, true);
  }

  /** Saves the game and, while the doors are open, the day in progress. Both go together so cash and the day agree. */
  private save(): void {
    const s = this.state;
    if (!s) return;
    writeJson(SAVE_KEY, s);
    const day = this.today;
    writeJson(DAY_KEY, day ? serializeDay({
      brand: s.brand, plan: day, clock: this.dayClock, paid: this.paidToday, requests: this.requests,
      handled: [...this.handled], missed: [...this.missed], hosting: this.scene.hostStats,
    }) : null);
  }
}

const menuSave = (s: GameState) => ({ brand: s.brand, day: s.day + 1, spoons: s.spoons, branches: s.franchises.length });
