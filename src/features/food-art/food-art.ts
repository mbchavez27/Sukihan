import type { DishId } from "@/features/game-data";
import { PALETTE, SIZE, spriteRows } from "./sprites";

const canvases = new Map<DishId, HTMLCanvasElement>();
const urls = new Map<DishId, string>();

/** The dish's sprite on a 16×16 canvas (cached). Scale it up with nearest-neighbour filtering to keep the pixels crisp. */
export function foodCanvas(id: DishId): HTMLCanvasElement {
  const cached = canvases.get(id);
  if (cached) return cached;
  const c = document.createElement("canvas");
  c.width = c.height = SIZE;
  const ctx = c.getContext("2d");
  if (ctx) spriteRows(id).forEach((row, y) => [...row].forEach((ch, x) => {
    const color = PALETTE[ch];
    if (!color) return;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 1, 1);
  }));
  canvases.set(id, c);
  return c;
}

/** A PNG data URL of the sprite, for <img> tags in the HUD. */
export function foodUrl(id: DishId): string {
  const cached = urls.get(id);
  if (cached) return cached;
  const url = foodCanvas(id).toDataURL();
  urls.set(id, url);
  return url;
}

/** `<img>` markup for a dish; `px` is the shown size (a multiple of 16 looks sharpest). */
export const foodImg = (id: DishId, px = 32, alt = ""): string =>
  `<img class="food-art" src="${foodUrl(id)}" width="${px}" height="${px}" alt="${alt}" draggable="false">`;
