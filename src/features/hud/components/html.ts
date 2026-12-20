import { clamp } from "@/lib/format";

/** Escapes text before it joins an HTML string. Use for anything the player typed. */
export const esc = (value: string | number): string =>
  String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

export type BarTone = "auto" | "accent" | "warn" | "money";
const TONE_COLORS: Readonly<Record<Exclude<BarTone, "auto">, string>> = { accent: "var(--hud-accent)", warn: "var(--hud-warn)", money: "var(--hud-money)" };

export function meter(fraction: number, tone: BarTone = "auto"): string {
  const f = clamp(fraction, 0, 1);
  const color = tone === "auto" ? (f > 0.66 ? "var(--hud-money)" : f > 0.4 ? "var(--hud-warn)" : "var(--hud-bad)") : TONE_COLORS[tone];
  return `<span class="meter"><i style="width:${Math.round(f * 100)}%;background:${color}"></i></span>`;
}

export const stars = (rating: number): string => {
  const n = Math.round(clamp(rating, 0, 5));
  return `<span class="stars" aria-label="${rating.toFixed(1)} of 5 stars">${"★".repeat(n)}<span class="dim">${"★".repeat(5 - n)}</span></span>`;
};

export const panel = (title: string, body: string, subtitle = ""): string => `
  <section class="panel" aria-label="${esc(title)}">
    <header class="panel-head"><div><h2>${esc(title)}</h2>${subtitle ? `<p>${subtitle}</p>` : ""}</div>
      <button class="icon-btn" data-action="close-panel" aria-label="Close panel">${icon("close")}</button></header>
    <div class="panel-body">${body}</div>
  </section>`;

export const section = (title: string, body: string): string => `<div class="group"><h3>${esc(title)}</h3>${body}</div>`;

export const stat = (value: string, label: string, tone = ""): string => `<div class="stat"><b class="${tone}">${value}</b><span>${label}</span></div>`;

const ICONS = {
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  branches: '<path d="M3 10h18l-2-6H5l-2 6z"/><path d="M5 10v10h14V10M9 20v-5h6v5"/>',
  expand: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  menu: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-2 6 0 8v10"/>',
  research: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/>',
  finance: '<path d="M3 20h18M6 16V10M11 16V6M16 16v-4M21 16V8"/>',
  milestones: '<path d="M6 21V4M6 4h11l-2 4 2 4H6"/>',
  news: '<path d="M4 18c4 0 6-3 6-7V6l4 3 4-3v5c0 5-4 9-10 9"/><circle cx="14.5" cy="10" r=".6"/>',
  default: '<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  awareness: '<path d="M3 12s3.5-7 9-7 9 7 9 7-3.5 7-9 7-9-7-9-7z"/><circle cx="12" cy="12" r="3"/>',
  wealth: '<circle cx="12" cy="12" r="9"/><path d="M15 8.5c-.6-1-1.8-1.5-3-1.5-1.7 0-3 1-3 2.3 0 3.2 6 1.6 6 4.7 0 1.3-1.3 2.5-3 2.5-1.3 0-2.5-.6-3-1.6M12 5v14"/>',
  competition: '<path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2"/>',
  profit: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
} as const;
export type IconName = keyof typeof ICONS;

export const icon = (name: IconName): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
