import { esc } from "./html";

export interface DialogOption { readonly label: string; readonly onChoose: () => void }

/** Modal dialog for event choices, confirmations and the new-game form. Pauses the game while open. */
export class Dialog {
  private readonly root: HTMLDivElement;
  private options: ReadonlyArray<DialogOption> = [];

  constructor(host: HTMLElement, private readonly onOpenChange: (open: boolean) => void) {
    this.root = document.createElement("div");
    this.root.className = "dialog-backdrop";
    this.root.hidden = true;
    host.append(this.root);
    this.root.addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-option]");
      if (!btn) return;
      const chosen = this.options[Number(btn.dataset.option)];
      this.close();
      chosen?.onChoose();
    });
  }

  get isOpen(): boolean { return !this.root.hidden; }

  /** Title and body are plain text; they are escaped here. */
  choose(title: string, body: string, options: ReadonlyArray<DialogOption>): void {
    this.options = options;
    this.show(`<h2>${esc(title)}</h2><p>${esc(body)}</p><div class="dialog-actions">${options.map((o, i) => `<button class="btn ${i ? "" : "primary"}" data-option="${i}">${esc(o.label)}</button>`).join("")}</div>`);
  }

  /** Name your restaurant to start. */
  newGame(onStart: (brand: string) => void, canCancel: boolean): void {
    this.options = canCancel ? [{ label: "Cancel", onChoose: () => {} }] : [];
    this.show(`<h2>Sukihan</h2><p>You have a tiny street stall, one stove and two plastic tables. Grow it into the most famous restaurant in the country.</p>
      <form id="new-game-form" class="form">
        <label for="brand-input">Name your restaurant</label><input id="brand-input" maxlength="24" value="Kain Tayo" required autocomplete="off">
        <div class="dialog-actions"><button class="btn primary big" type="submit">Open the stall</button>${canCancel ? '<button class="btn" type="button" data-option="0">Cancel</button>' : ""}</div>
      </form>`);
    const form = this.root.querySelector<HTMLFormElement>("#new-game-form");
    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      const brand = this.root.querySelector<HTMLInputElement>("#brand-input")?.value.trim().slice(0, 24) || "Kain Tayo";
      this.close();
      onStart(brand);
    });
  }

  /**
   * Free-form card with its own body markup. The body must already be escaped.
   * Options before `footerFrom` are drawn by the body itself as `[data-option="i"]` buttons (e.g. pickable cards).
   */
  card(html: string, options: ReadonlyArray<DialogOption>, footerFrom = 0): void {
    this.options = options;
    const footer = options.map((o, i) => i < footerFrom ? "" : `<button class="btn ${i ? "" : "primary big"}" data-option="${i}">${esc(o.label)}</button>`).join("");
    this.show(`${html}<div class="dialog-actions">${footer}</div>`);
  }

  close(): void {
    this.root.hidden = true;
    this.root.innerHTML = "";
    this.onOpenChange(false);
  }

  private show(html: string): void {
    this.root.innerHTML = `<div class="dialog" role="dialog" aria-modal="true">${html}</div>`;
    this.root.hidden = false;
    this.onOpenChange(true);
    this.root.querySelector<HTMLElement>("button, input")?.focus();
  }
}
