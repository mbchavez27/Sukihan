import { QUALITY_CHOICES, isQualityChoice, type QualityChoice, type QualityLevel } from "@/lib/graphics-settings";
import { esc, icon } from "./html";

/** What the menu knows about the restaurant you can go back to. */
export interface MenuSave { readonly brand: string; /** The day you would open next. */ readonly day: number; readonly spoons: number; readonly branches: number }

export interface MenuOptions {
  /** The restaurant to continue, if there is one. */
  readonly save?: MenuSave;
  /** True when opened from a running game: the first button resumes instead of loading. */
  readonly inGame: boolean;
  readonly onContinue: () => void;
  readonly onNewGame: () => void;
  readonly onHowToPlay: () => void;
  /** Graphics quality, always shown: it belongs to the device, not to a save. */
  readonly graphics: MenuGraphics;
  /** Sound and tutorial switches, shown while a game is running. */
  readonly settings?: MenuSettings;
  /** Cloud backup; left out when this copy of the game has no cloud. */
  readonly cloud?: MenuCloud;
}

export interface MenuCloud { readonly label: string; /** What it is set to, like "Off" or "Day 12". */ readonly value: string; readonly onOpen: () => void }

export interface MenuGraphics {
  readonly choice: QualityChoice;
  /** The level being drawn right now (what Auto settled on). */
  readonly level: QualityLevel;
  readonly onChoose: (choice: QualityChoice) => void;
}

export interface MenuSettings {
  readonly muted: boolean;
  readonly onSound: (on: boolean) => void;
  /** Whether the first-day coach is running; turning it on restarts it the next morning. */
  readonly tutorial: boolean;
  readonly onTutorial: (on: boolean) => void;
}

/** The title screen: continue, start a new stall, or read how to play. Sits over the 3D street, under dialogs. */
export class MainMenu {
  private readonly root: HTMLDivElement;
  private options?: MenuOptions;

  constructor(host: HTMLElement, private readonly onOpenChange: (open: boolean) => void) {
    this.root = document.createElement("div");
    this.root.className = "main-menu";
    this.root.hidden = true;
    host.append(this.root);
    this.root.addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-menu]");
      const o = this.options;
      if (!btn || !o) return;
      switch (btn.dataset.menu) {
        case "continue": this.close(); return o.onContinue();
        case "new": return o.onNewGame();
        case "how": return o.onHowToPlay();
        case "cloud": return o.cloud?.onOpen();
        case "sound": case "tutorial": {
          const on = btn.getAttribute("aria-checked") !== "true";
          btn.setAttribute("aria-checked", String(on));
          if (btn.dataset.menu === "sound") o.settings?.onSound(on);
          else o.settings?.onTutorial(on);
          return;
        }
      }
    });
    // Native radios give arrow keys, focus and grouping for free.
    this.root.addEventListener("change", (e) => {
      const input = e.target as HTMLInputElement;
      if (input.name === "graphics" && isQualityChoice(input.value)) this.options?.graphics.onChoose(input.value);
    });
  }

  /** Keeps "Auto (Medium)" true while the menu is open. */
  setGraphicsLevel(level: QualityLevel): void {
    const el = this.root.querySelector("#graphics-now");
    const auto = this.root.querySelector<HTMLInputElement>('input[name="graphics"][value="auto"]')?.checked;
    if (el) el.textContent = auto ? `Auto (${QUALITY_NAMES[level]})` : QUALITY_NAMES[level];
  }

  /** Who is signed in is only known a moment after the menu opens. */
  setCloud(cloud: MenuCloud | undefined): void {
    if (!this.options) return;
    this.options = { ...this.options, cloud };
    const slot = this.root.querySelector("#menu-cloud");
    if (slot) slot.innerHTML = cloudRow(cloud);
  }

  get isOpen(): boolean { return !this.root.hidden; }
  get canResume(): boolean { return !!this.options?.inGame; }

  show(options: MenuOptions): void {
    this.options = options;
    const s = options.save;
    const resume = s ? `<button class="btn primary big" data-menu="continue">${options.inGame ? "Resume" : "Continue"}</button>
      <p class="menu-save"><b>${esc(s.brand)}</b> · Day ${s.day}${s.spoons ? ` · ${s.spoons} Golden Spoon${s.spoons > 1 ? "s" : ""}` : ""}${s.branches ? ` · ${s.branches} branch${s.branches > 1 ? "es" : ""}` : ""}</p>` : "";
    this.root.innerHTML = `<div class="menu-card dialog" role="dialog" aria-modal="true" aria-labelledby="menu-title">
        <p class="menu-kicker">Kain tayo!</p>
        <h1 id="menu-title" class="menu-title">Sukihan</h1>
        <p class="menu-tagline">Grow a street stall into the most famous restaurant in the Philippines.</p>
        <div class="dialog-actions">${resume}
          <button class="btn ${s ? "" : "primary big"}" data-menu="new">New game</button>
          <button class="btn" data-menu="how">How to play</button>
        </div><div class="menu-settings">${graphicsRow(options.graphics)}<div id="menu-cloud">${cloudRow(options.cloud)}</div>${options.settings ? settingsRows(options.settings) : ""}</div>
      </div>`;
    this.root.hidden = false;
    this.onOpenChange(true);
    this.root.querySelector<HTMLElement>("button")?.focus();
  }

  close(): void {
    if (this.root.hidden) return;
    this.root.hidden = true;
    this.root.innerHTML = "";
    this.onOpenChange(false);
  }
}

const cloudRow = (c: MenuCloud | undefined): string => c ? `<button class="switch-row" data-menu="cloud">${icon("cloud")}<span>${esc(c.label)}</span><small>${esc(c.value)}</small></button>` : "";

/** Switches under the menu buttons. They used to sit on the HUD; the HUD now keeps only what you need while playing. */
const settingsRows = (o: MenuSettings): string => `
  <button class="switch-row" role="switch" data-menu="sound" aria-checked="${!o.muted}">${icon("sound")}<span>Sound</span><i aria-hidden="true"></i></button>
  <button class="switch-row" role="switch" data-menu="tutorial" aria-checked="${o.tutorial}">${icon("goals")}<span>Tutorial</span><i aria-hidden="true"></i></button>`;

const QUALITY_NAMES: Readonly<Record<QualityChoice, string>> = { auto: "Auto", low: "Low", medium: "Medium", high: "High" };

const graphicsRow = (g: MenuGraphics): string => `<fieldset class="graphics-row">
  <legend>${icon("gem")}<span>Graphics</span><small id="graphics-now">${g.choice === "auto" ? `Auto (${QUALITY_NAMES[g.level]})` : QUALITY_NAMES[g.level]}</small></legend>
  <div class="graphics-choices">${QUALITY_CHOICES.map((c) => `<label><input type="radio" name="graphics" value="${c}"${c === g.choice ? " checked" : ""}><span>${QUALITY_NAMES[c]}</span></label>`).join("")}</div>
  <p>Pick Low if the game feels slow.</p>
</fieldset>`;
