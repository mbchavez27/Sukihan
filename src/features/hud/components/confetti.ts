const COLORS = ["#e2704f", "#f2c14e", "#5aa9d6", "#7bb662", "#ef8fa6", "#b48ad6"] as const;

/** A short burst of paper confetti from the top of the screen. Skipped when the player prefers less motion. */
export function confetti(host: HTMLElement, pieces = 70): void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const layer = document.createElement("div");
  layer.className = "confetti";
  layer.setAttribute("aria-hidden", "true");
  for (let i = 0; i < pieces; i++) {
    const p = document.createElement("i");
    p.style.left = `${Math.random() * 100}%`;
    p.style.background = COLORS[i % COLORS.length] ?? "#e2704f";
    p.style.animationDelay = `${Math.random() * 0.4}s`;
    p.style.animationDuration = `${1.6 + Math.random() * 1.2}s`;
    p.style.setProperty("--drift", `${(Math.random() - 0.5) * 160}px`);
    p.style.setProperty("--spin", `${Math.random() * 720 - 360}deg`);
    layer.append(p);
  }
  host.append(layer);
  setTimeout(() => layer.remove(), 3200);
}
