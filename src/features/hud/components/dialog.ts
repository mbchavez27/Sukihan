import { CITIES, isCityId, marketSize, type CityId } from "@/features/game-data";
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

  /** Brand name and hometown form for a new company. */
  newGame(onStart: (brand: string, home: CityId) => void, canCancel: boolean): void {
    this.options = canCancel ? [{ label: "Cancel", onChoose: () => {} }] : [];
    const cities = CITIES.toSorted((a, b) => b.population - a.population).map((c) => `<option value="${c.id}">${c.name} (${c.group}, ${marketSize(c)} market)</option>`).join("");
    this.show(`<h2>Kainan Tycoon</h2><p>You have ₱600,000 and one small carinderia. Grow it into a chain across the Philippines.</p>
      <form id="new-game-form" class="form">
        <label for="brand-input">Restaurant name</label><input id="brand-input" maxlength="24" value="Kain Tayo" required>
        <label for="home-input">Hometown</label><select id="home-input">${cities}</select>
        <p class="hint">Big cities have more diners but higher rent and tougher rivals. Your home island group gets a free supply hub.</p>
        <div class="dialog-actions"><button class="btn primary" type="submit">Open for business</button>${canCancel ? '<button class="btn" type="button" data-option="0">Cancel</button>' : ""}</div>
      </form>`);
    const form = this.root.querySelector<HTMLFormElement>("#new-game-form");
    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      const brand = this.root.querySelector<HTMLInputElement>("#brand-input")?.value.trim().slice(0, 24) || "Kain Tayo";
      const home = this.root.querySelector<HTMLSelectElement>("#home-input")?.value ?? "";
      if (!isCityId(home)) return;
      this.close();
      onStart(brand, home);
    });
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
