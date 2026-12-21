/** Sili, turmeric, leaf, white and wood: the Sukihan palette. */
const COLORS = ["#d62f3c", "#e8a33d", "#3f8f4e", "#ffffff", "#8a5a35", "#f08a93"] as const;

/** A short burst of paper confetti from the top of the screen. Skipped when the player prefers less motion. */
export function confetti(host: HTMLElement, pieces = 70): void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const layer = document.createElement("div");
  layer.className = "confetti";
  layer.setAttribute("aria-hidden", "true");
  for (let i = 0; i < pieces; i++) {
    const p = document.createElement("i");
    p.style.left = `${Math.random() * 100}%`;
    p.style.background = COLORS[i % COLORS.length] ?? "#d62f3c";
    p.style.animationDelay = `${Math.random() * 0.4}s`;
    p.style.animationDuration = `${1.6 + Math.random() * 1.2}s`;
    p.style.setProperty("--drift", `${(Math.random() - 0.5) * 160}px`);
    p.style.setProperty("--spin", `${Math.random() * 720 - 360}deg`);
    layer.append(p);
  }
  host.append(layer);
  setTimeout(() => layer.remove(), 3200);
}
