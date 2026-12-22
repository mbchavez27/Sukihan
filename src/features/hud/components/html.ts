import { clamp } from "@/lib/format";

/** Escapes text before it joins an HTML string. Use for anything the player typed. */
export const esc = (value: string | number): string =>
  String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

export type BarTone = "auto" | "accent" | "warn" | "money";
const TONE_COLORS: Readonly<Record<Exclude<BarTone, "auto">, string>> = { accent: "var(--sili)", warn: "var(--turmeric)", money: "var(--leaf)" };

export function meter(fraction: number, tone: BarTone = "auto"): string {
  const f = clamp(fraction, 0, 1);
  const color = tone === "auto" ? (f > 0.66 ? "var(--leaf)" : f > 0.4 ? "var(--turmeric)" : "var(--sili)") : TONE_COLORS[tone];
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
  cloud: '<path d="M7 19h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 12.1 3.5 3.5 0 0 0 7 19z"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  shop: '<path d="M4 9h16l-1.5 11h-13z"/><path d="M8 9V7a4 4 0 0 1 8 0v2"/>',
  goals: '<path d="M6 21V4M6 4h11l-2 4 2 4H6"/>',
  news: '<path d="M4 18c4 0 6-3 6-7V6l4 3 4-3v5c0 5-4 9-10 9"/><circle cx="14.5" cy="10" r=".6"/>',
  fame: '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>',
  tables: '<path d="M4 10h16M6 10v9M18 10v9M8 14h8"/>',
  kitchen: '<path d="M5 11h14v8H5z"/><path d="M8 11V8a4 4 0 0 1 8 0v3M9 3v2M12 2v3M15 3v2"/>',
  staff: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1-4 4-6 7-6s6 2 7 6"/>',
  menu: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-2 6 0 8v10"/>',
  decor: '<path d="M12 3l2.6 5.6 6 .6-4.5 4 1.3 6-5.4-3.2L6.6 19l1.3-6-4.5-4 6-.6z"/>',
  play: '<path d="M8 5v14l11-7z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  fast: '<path d="M4 5v14l8-7zM12 5v14l8-7z"/>',
  spoon: '<ellipse cx="12" cy="6.5" rx="3.5" ry="4.5"/><path d="M12 11v10"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
  home: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10M10 20v-6h4v6"/>',
  sound: '<path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',
  gem: '<path d="M6 4h12l3 5-9 11L3 9z"/><path d="M3 9h18M9 9l3 11 3-11-3-5z"/>',
  chef: '<path d="M7 14a4 4 0 0 1-1-7.8A4.5 4.5 0 0 1 12 4a4.5 4.5 0 0 1 6 2.2A4 4 0 0 1 17 14"/><path d="M7 14v6h10v-6M7 17h10"/>',
  burger: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  list: '<path d="M8 4h8v3H8z"/><path d="M16 5h3v16H5V5h3"/><path d="m8 12 1.5 1.5L12 11M8 17l1.5 1.5L12 16M14 12.5h2.5M14 17.5h2.5"/>',
  move: '<path d="M12 3v18M3 12h18"/><path d="m9 6 3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
  muted: '<path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M17 9l5 6M22 9l-5 6"/>',
  /** A tied coin bag with a peso mark: the cash card. */
  coin: '<path d="M9 4h6l-1.5 3h-3z"/><path d="M10.5 7C6 9 4 13 4.5 16.5 5 19.5 8 21 12 21s7-1.5 7.5-4.5C20 13 18 9 13.5 7"/><path d="M10.5 11.5v6M10.5 11.5h2a1.6 1.6 0 0 1 0 3.2h-2M9 13h5"/>',
  /** A sari-sari store with an awning: Negosyo. */
  store: '<path d="M3 9h18l-1.5-5h-15z"/><path d="M3 9c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3"/><path d="M5 12v8h14v-8M10 20v-5h4v5"/>',
} as const;
export type IconName = keyof typeof ICONS;

export const icon = (name: IconName): string =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
