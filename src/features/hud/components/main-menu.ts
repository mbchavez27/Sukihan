import { esc } from "./html";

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
      }
    });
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
        </div>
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
