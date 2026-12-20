import type { HistoryPoint } from "@/features/simulation";
import { peso } from "@/lib/format";

/** Revenue and profit lines for the last 60 days. */
export function drawFinanceChart(canvas: HTMLCanvasElement, history: ReadonlyArray<HistoryPoint>): void {
  const data = history.slice(-60), w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext("2d");
  if (!ctx || !w) return;
  ctx.scale(dpr, dpr);
  ctx.font = "700 12px Nunito, sans-serif";
  if (data.length < 2) { ctx.fillStyle = "#6b6157"; ctx.fillText("Play a few days to see the trend.", 8, h / 2); return; }
  const max = Math.max(1, ...data.map((d) => d.revenue)), min = Math.min(0, ...data.map((d) => d.profit));
  const sy = (v: number) => h - 8 - ((v - min) / (max - min)) * (h - 18), sx = (i: number) => (i / (data.length - 1)) * w;
  ctx.strokeStyle = "rgba(43,38,34,0.35)"; ctx.beginPath(); ctx.moveTo(0, sy(0)); ctx.lineTo(w, sy(0)); ctx.stroke();
  const line = (pick: (d: HistoryPoint) => number, color: string) => {
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath();
    data.forEach((d, i) => (i ? ctx.lineTo(sx(i), sy(pick(d))) : ctx.moveTo(sx(i), sy(pick(d)))));
    ctx.stroke();
  };
  line((d) => d.revenue, "#5aa9d6");
  line((d) => d.profit, "#4f9d57");
  ctx.fillStyle = "#6b6157"; ctx.fillText(peso(max), 4, 13);
}
