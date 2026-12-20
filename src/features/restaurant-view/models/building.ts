import * as THREE from "three";
import { PALETTE, box, cyl, mat, part } from "./kit";

export interface RoomStyle {
  readonly floorA: string;
  readonly floorB: string;
  readonly wall: string;
  readonly trim: string;
  readonly awning: string;
}

/** Floor tiles, two cut-away walls with windows, a doorway and a striped awning facing the street. */
export function createRoom(width: number, depth: number, style: RoomStyle): THREE.Group {
  const g = new THREE.Group();
  const tile = 0.8;
  const cols = Math.ceil(width / tile), rows = Math.ceil(depth / tile);
  const tileGeom = box(tile, 0.06, tile);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const t = part(g, tileGeom, mat((i + j) % 2 ? style.floorA : style.floorB), -width / 2 + tile / 2 + i * tile, -0.03, -depth / 2 + tile / 2 + j * tile);
    t.castShadow = false;
  }
  part(g, box(width + 1.6, 0.1, depth + 2.4), mat("#cfc6b2"), 0, -0.1, 0.6).castShadow = false; // sidewalk

  const wallH = 2.2, wallT = 0.18;
  const wall = mat(style.wall), trim = mat(style.trim);
  part(g, box(width, wallH, wallT), wall, 0, wallH / 2, -depth / 2 - wallT / 2);
  part(g, box(wallT, wallH, depth), wall, -width / 2 - wallT / 2, wallH / 2, 0);
  part(g, box(width, 0.12, wallT + 0.04), trim, 0, wallH, -depth / 2 - wallT / 2);
  part(g, box(wallT + 0.04, 0.12, depth), trim, -width / 2 - wallT / 2, wallH, 0);
  part(g, box(width, 0.25, wallT + 0.02), trim, 0, 0.125, -depth / 2 - wallT / 2);

  const glass = mat("#bfe3ea", { emissive: "#9fd6e6" });
  const windows = Math.max(1, Math.floor(depth / 2.2));
  for (let i = 0; i < windows; i++) {
    const z = -depth / 2 + 2.4 + (i * (depth - 3)) / Math.max(1, windows);
    if (z > depth / 2 - 0.6) continue;
    part(g, box(0.06, 0.9, 1.0), glass, -width / 2 + 0.005, 1.3, z);
    part(g, box(0.1, 0.08, 1.1), trim, -width / 2 + 0.02, 0.82, z);
  }
  // A small striped awning over the door only, so it never hides the dining room.
  const awningW = Math.min(2.2, width * 0.35), stripes = 5, doorX = width / 2 - 0.9;
  for (let i = 0; i < stripes; i++) {
    const a = part(g, box(awningW / stripes, 0.04, 0.55), mat(i % 2 ? style.awning : PALETTE.white), doorX - awningW / 2 + (i + 0.5) * (awningW / stripes), 1.75, depth / 2 + 0.25);
    a.rotation.x = 0.3;
  }
  for (const x of [doorX - awningW / 2, doorX + awningW / 2]) part(g, box(0.06, 1.75, 0.06), trim, x, 0.875, depth / 2 + 0.5);
  part(g, box(0.9, 0.04, 0.6), mat(style.awning), doorX, 0.02, depth / 2 + 0.35).castShadow = false; // doormat
  return g;
}

/** The starting street stall: a sidewalk slab, a tarp roof on poles over the cooking cart, and no walls. */
export function createStall(width: number, depth: number): THREE.Group {
  const g = new THREE.Group();
  part(g, box(width + 1.6, 0.1, depth + 2.4), mat("#cfc6b2"), 0, -0.05, 0.6).castShadow = false;
  const tile = 0.8;
  for (let i = 0; i < Math.ceil(width / tile); i++) for (let j = 0; j < Math.ceil(depth / tile); j++) {
    part(g, box(tile - 0.04, 0.02, tile - 0.04), mat((i + j) % 2 ? "#ddd3bd" : "#d3c8b0"), -width / 2 + tile / 2 + i * tile, 0.01, -depth / 2 + tile / 2 + j * tile).castShadow = false;
  }
  const back = -depth / 2;
  const tarp = mat("#5aa9d6");
  for (let i = 0; i < 6; i++) part(g, box(width / 6, 0.04, 2.4), mat(i % 2 ? "#5aa9d6" : PALETTE.white), -width / 2 + (i + 0.5) * (width / 6), 2.3, back + 1.1).rotation.x = -0.12;
  for (const x of [-width / 2 + 0.1, width / 2 - 0.1]) for (const z of [back + 0.05, back + 2.2]) part(g, cyl(0.04, 0.04, 2.3, 6), mat(PALETTE.darkSteel), x, 1.15, z);
  part(g, box(width, 0.08, 0.06), tarp, 0, 2.18, back + 2.25);
  // A back fence so the stall reads as a spot on the street.
  for (let i = 0; i < Math.ceil(width / 0.5); i++) part(g, box(0.06, 0.7, 0.06), mat(PALETTE.wood), -width / 2 + 0.1 + i * 0.5, 0.35, back - 0.25);
  part(g, box(width, 0.06, 0.08), mat(PALETTE.wood), 0, 0.62, back - 0.25);
  return g;
}

/** A hanging sign painted with the restaurant's name. */
export function createSign(text: string, width: number, color: string): THREE.Mesh {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const paint = () => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#fbf3e2";
    ctx.fillRect(0, 0, 512, 128);
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#2b2622";
    ctx.strokeRect(5, 5, 502, 118);
    ctx.fillStyle = color;
    ctx.font = "700 64px Kalam, 'Comic Sans MS', cursive";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let size = 64;
    while (ctx.measureText(text).width > 470 && size > 24) { size -= 4; ctx.font = `700 ${size}px Kalam, 'Comic Sans MS', cursive`; }
    ctx.fillText(text, 256, 68);
    texture.needsUpdate = true;
  };
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  paint();
  // Repaint once the handwritten font has loaded.
  void document.fonts?.ready.then(paint);
  const w = Math.min(width * 0.7, 4.2);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  return sign;
}
