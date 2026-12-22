import * as THREE from "three";
import { PALETTE, box, capsule, cyl, detail, mat, part, slab, sphere } from "./kit";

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
  floorTiles(g, width, depth, style.floorA, style.floorB);
  part(g, slab(width + 1.6, 0.1, depth + 2.4), mat("#cfc6b2"), 0, -0.12, 0.6).castShadow = false; // sidewalk

  const wallH = 2.2, wallT = 0.18, back = -depth / 2, left = -width / 2;
  const wall = mat(style.wall), trim = mat(style.trim), white = mat(PALETTE.white);
  part(g, slab(width + wallT, wallH, wallT), wall, -wallT / 2, wallH / 2, back - wallT / 2);
  part(g, slab(wallT, wallH, depth), wall, left - wallT / 2, wallH / 2, 0);
  part(g, box(width + wallT + 0.06, 0.12, wallT + 0.08, 0.03), trim, -wallT / 2, wallH, back - wallT / 2);
  part(g, box(wallT + 0.08, 0.12, depth + 0.06, 0.03), trim, left - wallT / 2, wallH, 0);
  // Corner post at the open end, so the cut-away wall looks finished.
  part(g, box(wallT + 0.06, wallH, 0.1, 0.02), trim, left - wallT / 2, wallH / 2, depth / 2);

  const windows = Math.max(1, Math.floor(depth / 2.2)), at: number[] = [];
  for (let i = 0; i < windows; i++) {
    const z = back + 2.4 + (i * (depth - 3)) / Math.max(1, windows);
    if (z <= depth / 2 - 0.6) at.push(z);
  }
  // Skirting and wood panels under the windows.
  part(g, slab(0.035, 0.13, depth), trim, left + 0.015, 0.065, 0);
  part(g, slab(width, 0.13, 0.035), trim, 0, 0.065, back + 0.015);
  detail(() => {
    const n = Math.round(depth / 0.62), w = depth / n, panel = mat(`#${new THREE.Color(style.wall).multiplyScalar(0.86).getHexString()}`);
    for (let i = 0; i < n; i++) part(g, box(0.035, 0.42, w - 0.1, 0.012), panel, left + 0.004, 0.4, back + (i + 0.5) * w);
    part(g, slab(0.04, 0.035, depth), trim, left + 0.015, 0.68, 0);
  });
  for (const z of at) window(g, left, z, trim, white, style.awning);

  // A small striped awning over the door only, so it never hides the dining room.
  const awningW = Math.min(2.2, width * 0.35), stripes = 7, sw = awningW / stripes, doorX = width / 2 - 0.9, front = depth / 2;
  const canopy = new THREE.Group();
  for (let i = 0; i < stripes; i++) {
    const cloth = mat(i % 2 ? PALETTE.white : style.awning), x = -awningW / 2 + (i + 0.5) * sw;
    part(canopy, slab(sw, 0.035, 0.6), cloth, x, 0, 0);
    // Scalloped edge.
    part(canopy, slab(sw, 0.08, 0.025), cloth, x, -0.035, 0.295);
    for (const k of [-0.25, 0.25]) part(canopy, cyl(sw / 4, sw / 4, 0.025, 10), cloth, x + k * sw, -0.075, 0.295).rotation.x = Math.PI / 2;
  }
  part(canopy, cyl(0.03, 0.03, awningW + 0.06, 8), trim, 0, 0.01, -0.3).rotation.z = Math.PI / 2;
  canopy.position.set(doorX, 1.78, front + 0.25);
  canopy.rotation.x = 0.3;
  g.add(canopy);
  for (const x of [doorX - awningW / 2, doorX + awningW / 2]) {
    part(g, cyl(0.032, 0.032, 1.68, 8), trim, x, 0.84, front + 0.5);
    part(g, box(0.13, 0.06, 0.13, 0.02), trim, x, 0.03, front + 0.5);
  }
  // Doormat with a border.
  part(g, box(0.96, 0.03, 0.62, 0.012), mat(style.awning), doorX, 0.012, front + 0.35).castShadow = false;
  detail(() => { part(g, slab(0.82, 0.006, 0.48), mat(`#${new THREE.Color(style.awning).lerp(new THREE.Color("#ffffff"), 0.25).getHexString()}`), doorX, 0.029, front + 0.35).castShadow = false; });
  return g;
}

/** Tiles over a darker bed, so thin grout lines show between them. */
function floorTiles(g: THREE.Group, width: number, depth: number, a: string, b: string): void {
  const tile = 0.8, cols = Math.ceil(width / tile), rows = Math.ceil(depth / tile), top = slab(tile - 0.014, 0.06, tile - 0.014);
  const grout = `#${new THREE.Color(a).lerp(new THREE.Color(b), 0.5).multiplyScalar(0.72).getHexString()}`;
  part(g, slab(cols * tile, 0.05, rows * tile), mat(grout), (cols * tile - width) / 2, -0.031, (rows * tile - depth) / 2).castShadow = false;
  // Every few tiles is a shade off, like a floor laid from different boxes.
  const shade = (c: string, k: number) => `#${new THREE.Color(c).multiplyScalar(1 - k * 0.022).getHexString()}`;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const t = part(g, top, mat(shade((i + j) % 2 ? a : b, (i * 7 + j * 5) % 3), { rough: 0.6 }), -width / 2 + tile / 2 + i * tile, -0.03, -depth / 2 + tile / 2 + j * tile);
    t.castShadow = false;
  }
}

/** A framed window with four panes, a sill and gathered curtains. */
function window(g: THREE.Group, x: number, z: number, trim: THREE.Material, white: THREE.Material, cloth: string): void {
  part(g, slab(0.05, 0.86, 0.96), mat("#bfe3ea", { emissive: "#9fd6e6" }), x + 0.005, 1.32, z);
  for (const y of [0.88, 1.76]) part(g, box(0.09, 0.07, 1.08, 0.018), white, x + 0.02, y, z);
  for (const dz of [-0.5, 0.5]) part(g, box(0.09, 0.94, 0.07, 0.018), white, x + 0.02, 1.32, z + dz);
  part(g, slab(0.03, 0.86, 0.028), white, x + 0.035, 1.32, z);
  part(g, slab(0.03, 0.028, 0.96), white, x + 0.035, 1.36, z);
  part(g, box(0.17, 0.05, 1.2, 0.018), trim, x + 0.06, 0.835, z);
  detail(() => {
    part(g, cyl(0.014, 0.014, 1.3, 6), mat(PALETTE.darkWood), x + 0.09, 1.86, z).rotation.x = Math.PI / 2;
    const curtain = mat(`#${new THREE.Color(cloth).lerp(new THREE.Color("#fff4e0"), 0.35).getHexString()}`);
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) part(g, capsule(0.036, 0.92 - i * 0.03, 6), curtain, x + 0.085, 1.4 + i * 0.012, z + side * (0.59 - i * 0.056));
  });
}

/** The starting street stall: a sidewalk slab, a tarp roof on poles over the cooking cart, and no walls. */
export function createStall(width: number, depth: number): THREE.Group {
  const g = new THREE.Group();
  part(g, slab(width + 1.6, 0.1, depth + 2.4), mat("#cfc6b2"), 0, -0.056, 0.6).castShadow = false;
  const tile = 0.8, paver = slab(tile - 0.04, 0.02, tile - 0.04);
  for (let i = 0; i < Math.ceil(width / tile); i++) for (let j = 0; j < Math.ceil(depth / tile); j++) {
    part(g, paver, mat(["#ddd3bd", "#d3c8b0", "#d8cdb6"][(i * 2 + j) % 3] ?? "#ddd3bd"), -width / 2 + tile / 2 + i * tile, 0.01, -depth / 2 + tile / 2 + j * tile).castShadow = false;
  }
  const back = -depth / 2, wood = mat(PALETTE.wood), dark = mat(PALETTE.darkWood);
  // A striped tarp that sags between its poles, with a scalloped valance and guy ropes.
  const n = 8, sw = width / n, roof = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const cloth = mat(i % 2 ? "#5aa9d6" : PALETTE.white), x = -width / 2 + (i + 0.5) * sw, sag = Math.sin(((i + 0.5) / n) * Math.PI) * 0.07;
    part(roof, slab(sw, 0.03, 2.4), cloth, x, -sag, 0);
    part(roof, slab(sw, 0.1, 0.022), cloth, x, -sag - 0.05, 1.2);
    for (let k = -1; k <= 1; k++) part(roof, cyl(sw / 6, sw / 6, 0.022, 10), cloth, x + (k * sw) / 3, -sag - 0.1, 1.2).rotation.x = Math.PI / 2;
  }
  roof.position.set(0, 2.36, back + 1.1);
  roof.rotation.x = 0.1;
  g.add(roof);
  for (const x of [-width / 2 + 0.1, width / 2 - 0.1]) for (const z of [back + 0.05, back + 2.2]) {
    part(g, cyl(0.036, 0.04, 2.34, 8), mat("#c79a62"), x, 1.17, z);
    part(g, cyl(0.13, 0.15, 0.1, 10), mat("#a9a294"), x, 0.05, z);
    detail(() => { for (const y of [0.5, 1.05, 1.6]) part(g, cyl(0.043, 0.043, 0.025, 8), mat("#a67c48"), x, y, z); part(g, sphere(0.05, 6), mat("#5aa9d6"), x, 2.36, z); });
  }
  // A picket fence so the stall reads as a spot on the street.
  const pickets = Math.ceil(width / 0.25);
  for (let i = 0; i < pickets; i++) part(g, box(0.13, 0.72 + (i % 3) * 0.03, 0.035, 0.012), i % 4 === 1 ? dark : wood, -width / 2 + 0.1 + (i * (width - 0.2)) / (pickets - 1), 0.36, back - 0.25);
  for (const y of [0.2, 0.56]) part(g, slab(width, 0.06, 0.035), dark, 0, y, back - 0.285);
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
    ctx.font = "800 64px Nunito, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let size = 64;
    while (ctx.measureText(text).width > 470 && size > 24) { size -= 4; ctx.font = `800 ${size}px Nunito, system-ui, sans-serif`; }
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
