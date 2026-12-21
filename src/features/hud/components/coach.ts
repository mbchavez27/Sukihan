import type { TutorStep } from "../domain/tutorial";
import { esc } from "./html";

/**
 * The tutorial's speech bubble. It points at the thing to tap (HUD buttons, the morning card, or
 * the tags floating over the 3D floor) and follows it as the camera or the card moves.
 */
export class Coach {
  private readonly el: HTMLElement;
  private step?: TutorStep;
  private target?: Element;
  private timer?: ReturnType<typeof setInterval>;

  constructor(root: HTMLElement, onNext: () => void, onSkip: () => void) {
    this.el = document.createElement("div");
    this.el.className = "coach-bubble";
    this.el.setAttribute("role", "status");
    this.el.hidden = true;
    this.el.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-coach]");
      if (b?.dataset.coach === "next") onNext();
      if (b?.dataset.coach === "skip") onSkip();
    });
    root.append(this.el);
  }

  show(step: TutorStep, n: number, total: number): void {
    if (step !== this.step) {
      this.step = step;
      this.el.innerHTML = `<p>${esc(step.text)}</p><div class="coach-foot"><span>${n} of ${total}</span>
        <button class="link" data-coach="skip">Skip tutorial</button>${step.next ? '<button class="btn small primary" data-coach="next">Next</button>' : ""}</div>`;
    }
    this.el.hidden = false;
    this.place();
    this.timer ??= setInterval(() => this.place(), 120);
  }

  hide(): void {
    this.step = undefined;
    this.el.hidden = true;
    this.glow(undefined);
    clearInterval(this.timer);
    this.timer = undefined;
  }

  /** Sits just below the target (or above it near the bottom of the screen), arrow pointing at it. */
  private place(): void {
    if (!this.step) return;
    const found = [...document.querySelectorAll(this.step.target)].find((t) => { const r = t.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
    this.glow(found);
    const box = this.el.getBoundingClientRect();
    if (!found) {
      this.el.dataset.arrow = "none";
      this.el.style.left = `${Math.round((innerWidth - box.width) / 2)}px`;
      this.el.style.top = `${Math.round(innerHeight * 0.18)}px`;
      return;
    }
    const r = found.getBoundingClientRect();
    const below = r.bottom + 14 + box.height < innerHeight - 8;
    const left = Math.min(Math.max(8, r.left + r.width / 2 - box.width / 2), innerWidth - box.width - 8);
    this.el.dataset.arrow = below ? "up" : "down";
    this.el.style.left = `${Math.round(left)}px`;
    this.el.style.top = `${Math.round(below ? r.bottom + 14 : r.top - 14 - box.height)}px`;
    this.el.style.setProperty("--arrow-x", `${Math.round(Math.min(Math.max(18, r.left + r.width / 2 - left), box.width - 18))}px`);
  }

  private glow(t: Element | undefined): void {
    if (t === this.target) return;
    this.target?.classList.remove("coach-glow");
    t?.classList.add("coach-glow");
    this.target = t;
  }
}
