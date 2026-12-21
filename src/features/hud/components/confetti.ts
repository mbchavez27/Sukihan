/** Fiesta colors, from the theme tokens in hud.css. */
const COLORS = ["var(--fiesta-red)", "var(--fiesta-yellow)", "var(--fiesta-blue)", "var(--fiesta-green)", "var(--surface)"] as const;

/**
 * A fiesta: banderitas drop from the top, a "Fiesta na!" sign swings in, and paper confetti falls.
 * Skipped when the player prefers less motion.
 */
export function confetti(host: HTMLElement, pieces = 60): void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  host.querySelector(".confetti")?.remove();
  const layer = document.createElement("div");
  layer.className = "confetti";
  layer.setAttribute("aria-hidden", "true");
  layer.innerHTML = '<i class="fiesta-flags"></i><b class="fiesta-banner">Fiesta na!</b>';
  for (let i = 0; i < pieces; i++) {
    const p = document.createElement("i");
    p.className = "piece";
    p.style.left = `${Math.random() * 100}%`;
    p.style.background = COLORS[i % COLORS.length] ?? COLORS[0];
    p.style.animationDelay = `${0.3 + Math.random() * 0.4}s`;
    p.style.animationDuration = `${1.6 + Math.random() * 1.2}s`;
    p.style.setProperty("--drift", `${(Math.random() - 0.5) * 160}px`);
    p.style.setProperty("--spin", `${Math.random() * 720 - 360}deg`);
    layer.append(p);
  }
  host.append(layer);
  setTimeout(() => layer.remove(), 3400);
}
