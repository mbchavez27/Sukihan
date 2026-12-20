import { FORMATS, isDeliveryOnly } from "@/features/game-data";
import { seatCount, type Branch } from "@/features/simulation";

const GUEST_COLORS = ["#ff8a65", "#ffd54f", "#81c784", "#64b5f6", "#ba68c8", "#f06292", "#4dd0e1"] as const;
const guestColor = (i: number) => GUEST_COLORS[i % GUEST_COLORS.length] ?? "#ffffff";
/** Stable pseudo-random in [0,1) so the floor animates without stored state. */
const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

/** Draws a small top-down view of a branch: kitchen, tables, guests, servers, cleaners and dirt. */
export function drawBranchScene(canvas: HTMLCanvasElement, b: Branch, timeMs: number): void {
  const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (!w || !h) return;
  if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const f = FORMATS[b.format], y = b.yesterday;
  const dot = (x: number, yy: number, color: string, r = 5) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, yy, r, 0, Math.PI * 2); ctx.fill(); };

  for (let i = 0; i < w / 20; i++) for (let j = 0; j < h / 20; j++) { ctx.fillStyle = (i + j) % 2 ? "#243649" : "#1f3042"; ctx.fillRect(i * 20, j * 20, 20, 20); }
  ctx.fillStyle = "#3a5068"; ctx.fillRect(0, 0, w, 36);
  ctx.fillStyle = "#7d93ab"; ctx.fillRect(0, 34, w, 4);
  for (let i = 0; i < 5; i++) { ctx.fillStyle = "#26384b"; ctx.fillRect(12 + (i * (w - 24)) / 5, 6, (w - 24) / 5 - 8, 14); }
  for (let i = 0; i < b.cooks; i++) {
    const x = 20 + ((i + 0.5) / b.cooks) * (w - 40) + Math.sin(timeMs / 400 + i) * 8;
    dot(x, 26, "#ff9f43"); ctx.fillStyle = "#fff"; ctx.fillRect(x - 4, 17, 8, 4);
  }

  const occupancy = y ? Math.min(1, y.served / Math.max(1, y.seatCapacity)) : 0;
  if (f.layout === "counter") {
    ctx.fillStyle = "#8a6d3b"; ctx.fillRect(w * 0.1, 54, w * 0.8, 12);
    const queue = Math.min(24, Math.round(occupancy * 14 + (y && y.demand > y.served ? 8 : 0)));
    for (let i = 0; i < queue; i++) dot(w * 0.15 + (i % 12) * (w * 0.06), 86 + Math.floor(i / 12) * 22 + Math.sin(timeMs / 300 + i) * 1.5, guestColor(i));
    if (isDeliveryOnly(f)) for (let i = 0; i < 3; i++) {
      const x = ((timeMs / 12 + (i * w) / 3) % (w + 40)) - 20;
      ctx.fillStyle = "#38d6c0"; ctx.fillRect(x, h - 24, 22, 10); dot(x + 4, h - 12, "#111", 4); dot(x + 18, h - 12, "#111", 4);
    } else for (let i = 0; i < b.servers; i++) dot(w * 0.2 + (i * w * 0.6) / Math.max(1, b.servers), 46, "#4cb3ff");
  } else {
    const tables = Math.ceil(seatCount(b) / 4), cols = Math.max(1, Math.ceil(Math.sqrt((tables * w) / (h - 50)))), rows = Math.ceil(tables / cols);
    const cw = w / cols, ch = (h - 50) / rows;
    const centre = (i: number) => ({ x: ((i % cols) + 0.5) * cw, y: 48 + (Math.floor(i / cols) + 0.5) * ch });
    for (let i = 0; i < tables; i++) {
      const { x, y: cy } = centre(i), size = Math.min(cw, ch) * 0.42;
      ctx.fillStyle = b.format === "fine" ? "#f3ece0" : "#a77b4f"; ctx.fillRect(x - size / 2, cy - size / 2, size, size);
      if (hash(i, Math.floor(timeMs / 4000 + i * 0.37)) < occupancy) {
        const n = 2 + Math.floor(hash(i, 7) * 3);
        for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + 0.6; dot(x + Math.cos(a) * size * 0.75, cy + Math.sin(a) * size * 0.75, guestColor(i + k), Math.max(3, size * 0.18)); }
      }
    }
    for (let i = 0; i < b.servers; i++) {
      const target = centre(Math.floor(hash(i, Math.floor(timeMs / 2500)) * tables));
      const phase = (timeMs % 2500) / 2500, k = phase < 0.5 ? phase * 2 : 2 - phase * 2;
      dot(w / 2 + (target.x - w / 2) * k, 40 + (target.y - 40) * k, "#4cb3ff", 4.5);
    }
  }
  for (let i = 0; i < b.cleaners; i++) dot(w * hash(i, Math.floor(timeMs / 6000)) * 0.9 + 10 + Math.sin(timeMs / 500 + i) * 10, h - 14, "#62e08a", 4);
  if (b.cleanliness < 0.5) for (let i = 0; i < Math.round((0.5 - b.cleanliness) * 40); i++) { ctx.fillStyle = "#6b5233"; ctx.fillRect(hash(i, 1) * w, 44 + hash(i, 2) * (h - 50), 3, 3); }
}
