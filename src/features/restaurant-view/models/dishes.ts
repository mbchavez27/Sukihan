import * as THREE from "three";
import type { DishId } from "@/features/game-data";
import { PALETTE, box, capsule, cyl, detail, dome, lathe, mat, part, slab, sphere, torus } from "./kit";

/**
 * A small 3D model of every dish, sized for the plates on the tables (about 27 cm across, origin on the table top).
 * Everything here is plain and solid, so a served dish merges into a single draw call.
 */

/** Even but natural-looking spots inside a circle (a sunflower spiral). */
function scatter(n: number, radius: number, place: (x: number, z: number, i: number) => void): void {
  for (let i = 0; i < n; i++) {
    const r = radius * Math.sqrt((i + 0.5) / n), a = i * 2.39996;
    place(Math.cos(a) * r, Math.sin(a) * r, i);
  }
}

function plate(g: THREE.Group, color: string = PALETTE.white): void {
  part(g, lathe([[0, 0], [0.075, 0], [0.135, 0.022], [0.13, 0.026], [0.08, 0.01], [0, 0.01]], 13), mat(color));
}

function bowl(g: THREE.Group, color: string, soup: string): void {
  part(g, lathe([[0, 0], [0.055, 0], [0.06, 0.012], [0.105, 0.045], [0.12, 0.078], [0.112, 0.08], [0.1, 0.055]], 13), mat(color));
  part(g, cyl(0.108, 0.1, 0.012, 13), mat(soup), 0, 0.058, 0);
}

function rice(g: THREE.Group, x: number, z: number, y = 0.01): void {
  part(g, dome(0.052, 0.5, 9), mat(PALETTE.rice), x, y, z).scale.y = 0.85;
  detail(() => { part(g, sphere(0.007, 4), mat("#c99a33"), x, y + 0.043, z); });
}

/** A rounded lump of meat or vegetable. */
function lump(g: THREE.Group, r: number, color: string, x: number, y: number, z: number, long = 1.3): void {
  const m = part(g, sphere(r, 7), mat(color), x, y, z);
  m.scale.set(long, 0.75, 1);
  m.rotation.y = x * 40 + z * 23;
}

function greens(g: THREE.Group, x: number, y: number, z: number, n = 3): void {
  for (let i = 0; i < n; i++) {
    const leaf = part(g, sphere(0.026, 5), mat(i % 2 ? "#74b552" : PALETTE.greens), x + Math.cos(i * 2.2) * 0.016, y, z + Math.sin(i * 2.2) * 0.016);
    leaf.scale.set(1.3, 0.35, 0.7);
    leaf.rotation.y = i * 1.3;
  }
}

const calamansi = (g: THREE.Group, x: number, z: number, y = 0.022) => { part(g, dome(0.017, 0.5, 7), mat("#7fb83a"), x, y, z).rotation.x = Math.PI; part(g, cyl(0.0165, 0.0165, 0.003, 8), mat("#d9e86a"), x, y + 0.001, z); };

/** A fried egg, sunny side up. */
function egg(g: THREE.Group, x: number, y: number, z: number): void {
  part(g, cyl(0.045, 0.047, 0.008, 9), mat("#fffdf0"), x, y, z).scale.set(1.12, 1, 0.92);
  part(g, dome(0.019, 0.5, 8), mat("#f6b921"), x + 0.004, y + 0.003, z).scale.y = 0.75;
}

function tallCup(g: THREE.Group, layers: ReadonlyArray<readonly [string, number]>): number {
  let y = 0.008;
  part(g, cyl(0.052, 0.055, 0.008, 12), mat("#cfe9ee"), 0, 0.004, 0);
  for (const [color, h] of layers) {
    const r = 0.042 + y * 0.1;
    part(g, cyl(r + h * 0.1, r, h, 12), mat(color), 0, y + h / 2, 0);
    y += h;
  }
  return y;
}

const MODELS: Readonly<Record<DishId, (g: THREE.Group) => void>> = {
  adobo(g) {
    plate(g);
    rice(g, 0.055, -0.03);
    part(g, cyl(0.062, 0.062, 0.004, 11), mat("#5a3018"), -0.03, 0.012, 0.012);
    for (const [x, z, r] of [[-0.06, -0.012, 0.03], [-0.018, 0.045, 0.03], [-0.045, 0.048, 0.024], [-0.012, 0.0, 0.026]] as const) lump(g, r, "#7a3f1f", x, 0.027, z);
    detail(() => { for (const [x, z] of [[-0.035, 0.018], [-0.005, 0.06]] as const) part(g, sphere(0.007, 5), mat("#2b1a12"), x, 0.044, z); part(g, slab(0.034, 0.003, 0.014), mat("#5f7a34"), -0.05, 0.053, 0.0).rotation.y = 0.6; });
  },
  silog(g) {
    plate(g);
    rice(g, -0.05, -0.035);
    egg(g, 0.048, 0.02, -0.032);
    scatter(6, 0.05, (x, z, i) => { const m = part(g, box(0.045, 0.012, 0.026, 0.005), mat(i % 2 ? "#8a3b22" : "#a34a2a"), x * 1.2, 0.02 + (i % 3) * 0.006, 0.056 + z * 0.5); m.rotation.set(0.15, i * 1.1, 0.1); });
    detail(() => { for (const x of [-0.082, -0.066]) part(g, cyl(0.014, 0.014, 0.005, 8), mat("#d94a3a"), x, 0.018, 0.03); });
  },
  pancit(g) {
    plate(g);
    part(g, dome(0.085, 0.5, 11), mat("#d9a63e"), 0, 0.008, 0).scale.y = 0.45;
    for (let i = 0; i < 7; i++) { const n = part(g, torus(0.03 + (i % 3) * 0.013, 0.006), mat(i % 2 ? "#ecc55e" : "#e0b04a"), Math.cos(i * 2.4) * 0.03, 0.036 + (i % 3) * 0.004, Math.sin(i * 2.4) * 0.03); n.rotation.set(Math.PI / 2 + Math.sin(i) * 0.4, Math.cos(i * 2) * 0.35, 0); }
    scatter(7, 0.06, (x, z, i) => { part(g, box(0.028, 0.008, 0.011, 0.003), mat(["#e48b2f", "#5c9b3c", "#e9a38a"][i % 3] ?? "#e48b2f"), x, 0.05 - Math.hypot(x, z) * 0.3, z).rotation.y = i * 1.7; });
    calamansi(g, 0.092, 0.045);
  },
  lumpia(g) {
    plate(g);
    for (let i = 0; i < 5; i++) part(g, capsule(0.0155, 0.115, 7), mat(i % 2 ? "#d08a35" : "#c2782a"), -0.028, i < 3 ? 0.025 : 0.05, i < 3 ? -0.036 + i * 0.034 : -0.02 + (i - 3) * 0.034).rotation.z = Math.PI / 2;
    part(g, lathe([[0, 0.01], [0.024, 0.01], [0.034, 0.032], [0.028, 0.032], [0.022, 0.024]], 9), mat("#f2f0ea"), 0.078, 0, 0.03);
    part(g, cyl(0.027, 0.024, 0.006, 9), mat("#d94a2a"), 0.078, 0.027, 0.03);
    greens(g, 0.07, 0.024, -0.045);
  },
  sinigang(g) {
    bowl(g, "#e6dcc8", "#d8b27a");
    for (const [x, z] of [[-0.04, -0.03], [0.035, -0.045], [-0.01, 0.05]] as const) lump(g, 0.026, "#c98a6a", x, 0.068, z);
    greens(g, 0.055, 0.069, 0.02, 4);
    greens(g, -0.06, 0.069, 0.025, 3);
    part(g, dome(0.022, 0.5, 8), mat("#e0523f"), 0.012, 0.062, 0.004);
    part(g, cyl(0.02, 0.02, 0.01, 8), mat("#f6f0e2"), -0.03, 0.067, 0.012);
    detail(() => { part(g, capsule(0.008, 0.06, 6), mat("#5c9b3c"), 0.045, 0.071, 0.055).rotation.set(0, 0.6, Math.PI / 2); });
  },
  halohalo(g) {
    const y = tallCup(g, [["#7a2f22", 0.022], ["#e8b13a", 0.018], ["#5c9b3c", 0.016], ["#eef8fb", 0.045]]);
    part(g, dome(0.054, 0.5, 11), mat("#f7fbfd"), 0, y - 0.002, 0);
    part(g, sphere(0.032, 9), mat("#8a5ab0"), -0.018, y + 0.046, 0.008);
    part(g, box(0.034, 0.018, 0.03, 0.007), mat("#e2a04a"), 0.028, y + 0.044, 0.014).rotation.z = -0.3;
    detail(() => { for (let i = 0; i < 5; i++) part(g, sphere(0.0075, 5), mat(["#d94a3a", "#74b552", "#f2c14e"][i % 3] ?? "#d94a3a"), Math.cos(i * 1.3) * 0.044, y + 0.026, Math.sin(i * 1.3) * 0.044); part(g, cyl(0.004, 0.004, 0.1, 5), mat("#c9cdd1"), 0.02, y + 0.06, -0.025).rotation.z = -0.35; });
  },
  milktea(g) {
    const y = tallCup(g, [["#3a241a", 0.03], ["#c79a6b", 0.085]]);
    for (let i = 0; i < 9; i++) part(g, sphere(0.009, 5), mat("#1f1410"), Math.cos(i * 0.7) * 0.046, 0.016 + (i % 2) * 0.013, Math.sin(i * 0.7) * 0.046);
    part(g, cyl(0.057, 0.057, 0.008, 12), mat("#fbf3e2"), 0, y + 0.004, 0);
    part(g, cyl(0.0085, 0.0085, 0.12, 7), mat("#e2704f"), 0.012, y + 0.03, 0).rotation.z = -0.16;
    detail(() => { part(g, cyl(0.0545, 0.052, 0.034, 12), mat("#e2704f"), 0, 0.078, 0); });
  },
  inasal(g) {
    plate(g, "#5fa24a");
    rice(g, 0.062, -0.034);
    part(g, sphere(0.045, 9), mat("#e08a2f"), -0.035, 0.034, -0.012).scale.set(1.15, 0.65, 1);
    const drum = part(g, capsule(0.024, 0.085, 8), mat("#d47a26"), 0.0, 0.032, 0.045);
    drum.rotation.set(0, -0.35, Math.PI / 2);
    part(g, capsule(0.008, 0.045, 6), mat("#f3e6cf"), 0.055, 0.032, 0.064).rotation.set(0, -0.35, Math.PI / 2);
    detail(() => { for (let i = 0; i < 4; i++) part(g, slab(0.006, 0.004, 0.05), mat("#7a3b1e"), -0.066 + i * 0.02, 0.0625 - Math.abs(i - 1.5) * 0.003, -0.012).rotation.y = 0.4; });
    calamansi(g, 0.078, 0.028);
  },
  sisig(g) {
    // A cast-iron plate on a wooden board, egg on top.
    part(g, box(0.29, 0.014, 0.2, 0.006), mat("#9a6a42"), 0, 0.007, 0);
    part(g, lathe([[0, 0.014], [0.085, 0.014], [0.108, 0.034], [0.1, 0.034], [0.082, 0.022], [0, 0.022]], 12), mat("#3a3633", { rough: 0.6 })).scale.x = 1.15;
    scatter(20, 0.08, (x, z, i) => lump(g, 0.013, ["#9a5a35", "#b8733f", "#e0ad85"][i % 3] ?? "#9a5a35", x * 1.12, 0.031 + (0.08 - Math.hypot(x, z)) * 0.12, z));
    egg(g, 0, 0.047, 0);
    detail(() => { for (const [x, z] of [[0.062, 0.03], [-0.065, 0.02], [0.02, -0.062]] as const) part(g, torus(0.009, 0.003), mat("#d94a3a"), x, 0.046, z).rotation.x = Math.PI / 2; });
  },
  lechon(g) {
    plate(g);
    for (let i = 0; i < 5; i++) {
      const slice = new THREE.Group();
      part(slice, box(0.055, 0.02, 0.022, 0.006), mat("#e9b79a"), 0, 0, 0);
      part(slice, box(0.055, 0.014, 0.024, 0.005), mat("#b5562a"), 0, 0.016, 0);
      part(slice, slab(0.055, 0.005, 0.023), mat("#f8e3d2"), 0, 0.005, 0);
      slice.position.set(-0.034 + (i % 2) * 0.012, 0.024, -0.056 + i * 0.028);
      slice.rotation.set(0.35, 0.15, 0);
      g.add(slice);
    }
    part(g, lathe([[0, 0.01], [0.024, 0.01], [0.034, 0.032], [0.028, 0.032], [0.022, 0.024]], 9), mat("#f2f0ea"), 0.072, 0, 0.028);
    part(g, cyl(0.027, 0.024, 0.006, 9), mat("#7a4a22"), 0.072, 0.027, 0.028);
    greens(g, 0.062, 0.024, -0.048);
  },
  burger(g) {
    plate(g);
    const x = -0.025;
    part(g, cyl(0.056, 0.05, 0.018, 12), mat("#dd9a45"), x, 0.02, 0);
    part(g, cyl(0.06, 0.06, 0.014, 11), mat("#5a2f1a"), x, 0.036, 0);
    part(g, slab(0.1, 0.004, 0.1), mat("#f6c431"), x, 0.045, 0).rotation.y = 0.5;
    part(g, cyl(0.062, 0.058, 0.007, 9), mat("#7bb662"), x, 0.05, 0);
    part(g, cyl(0.05, 0.05, 0.007, 11), mat("#d94a3a"), x, 0.056, 0);
    part(g, dome(0.058, 0.5, 12), mat("#e2a04a"), x, 0.059, 0).scale.y = 0.72;
    detail(() => { for (let i = 0; i < 8; i++) { const a = i * 2.4, r = 0.01 + i * 0.0038; part(g, sphere(0.0045, 4), mat("#fff6dc"), x + Math.cos(a) * r, 0.059 + 0.72 * Math.sqrt(0.058 ** 2 - r * r), Math.sin(a) * r); } });
    for (let i = 0; i < 6; i++) part(g, box(0.055, 0.0115, 0.0115, 0.003), mat(i % 2 ? "#f2c14e" : "#e8b13a"), 0.074, 0.02 + (i % 3) * 0.01, -0.035 + i * 0.014).rotation.y = 1.2 + i * 0.35;
  },
  karekare(g) {
    bowl(g, "#8a4b33", "#c8782a");
    for (const [x, z] of [[-0.035, -0.035], [0.03, 0.045], [0.045, -0.03]] as const) { part(g, cyl(0.026, 0.026, 0.02, 9), mat("#9a5a35"), x, 0.068, z); part(g, cyl(0.011, 0.011, 0.022, 7), mat("#efe6d2"), x, 0.068, z); }
    greens(g, -0.055, 0.07, 0.03, 4);
    for (const z of [-0.004, 0.012]) part(g, capsule(0.008, 0.075, 6), mat("#5c9b3c"), -0.002, 0.071, z).rotation.set(0, 0.5, Math.PI / 2);
    part(g, capsule(0.015, 0.055, 7), mat("#6a3f86"), 0.0, 0.069, 0.07).rotation.set(0, -0.3, Math.PI / 2);
  },
  bulalo(g) {
    bowl(g, "#e6dcc8", "#d9b983");
    part(g, cyl(0.045, 0.045, 0.028, 11), mat("#8f5236"), -0.03, 0.068, -0.02);
    part(g, cyl(0.026, 0.026, 0.044, 10), mat("#f3e9d6"), -0.03, 0.072, -0.02);
    part(g, cyl(0.016, 0.016, 0.046, 8), mat("#e2b98a"), -0.03, 0.072, -0.02);
    part(g, cyl(0.022, 0.022, 0.045, 10), mat("#f2c931"), 0.055, 0.072, -0.03).rotation.set(1.2, 0, 0.5);
    part(g, cyl(0.009, 0.009, 0.047, 7), mat("#fbf3d2"), 0.055, 0.072, -0.03).rotation.set(1.2, 0, 0.5);
    greens(g, 0.03, 0.07, 0.055, 5);
    detail(() => scatter(6, 0.08, (x, z) => { part(g, sphere(0.004, 4), mat("#2b2622"), x, 0.065, z); }));
  },
  belly(g) {
    // Rolled lechon belly, sliced to show the spiral.
    plate(g);
    for (let i = 0; i < 3; i++) {
      const roll = new THREE.Group(), r = 0.043;
      part(roll, cyl(r, r, 0.02, 12), mat("#a84a22"));
      part(roll, cyl(r * 0.86, r * 0.86, 0.0212, 12), mat("#f8e3d2"));
      part(roll, cyl(r * 0.66, r * 0.66, 0.0224, 11), mat("#d98f70"));
      part(roll, cyl(r * 0.42, r * 0.42, 0.0236, 9), mat("#f8e3d2"));
      part(roll, cyl(r * 0.22, r * 0.22, 0.0248, 7), mat("#5c9b3c"));
      roll.position.set(-0.052 + i * 0.045, 0.03 + i * 0.006, -0.018 + (i % 2) * 0.035);
      roll.rotation.set(0.25, 0, -0.32);
      g.add(roll);
    }
    greens(g, 0.075, 0.024, 0.045, 4);
    calamansi(g, -0.045, 0.074);
  },
  steak(g) {
    part(g, box(0.29, 0.018, 0.21, 0.008), mat("#8a5a38"), 0, 0.009, 0);
    detail(() => { for (const z of [-0.05, 0.045]) part(g, slab(0.27, 0.001, 0.003), mat("#6b4229"), 0, 0.0185, z); });
    part(g, cyl(0.066, 0.068, 0.026, 12), mat("#6a2a1e"), -0.035, 0.031, 0).scale.set(1.15, 1, 0.85);
    part(g, sphere(0.034, 8), mat("#6a2a1e"), 0.035, 0.03, 0.024).scale.set(1.1, 0.4, 0.9);
    detail(() => { for (let i = 0; i < 4; i++) part(g, slab(0.09 - Math.abs(i - 1.5) * 0.018, 0.003, 0.006), mat("#2e120c"), -0.035, 0.0445, -0.03 + i * 0.02).rotation.y = 0.5; });
    part(g, box(0.024, 0.011, 0.024, 0.004), mat("#fbe9a6"), -0.03, 0.051, 0).rotation.y = 0.4;
    for (let i = 0; i < 3; i++) { const a = part(g, capsule(0.0065, 0.09, 6), mat("#5c9b3c"), 0.086, 0.025, -0.045 + i * 0.014); a.rotation.set(0, 0.15 * i, Math.PI / 2); }
    for (const [x, z] of [[0.09, 0.045], [0.115, 0.03], [0.108, 0.062]] as const) part(g, sphere(0.0165, 7), mat("#e8c25a"), x, 0.031, z);
  },
};

export const DISH_MODELS = Object.keys(MODELS) as DishId[];

export function createDish(id: DishId): THREE.Group {
  const g = new THREE.Group();
  MODELS[id](g);
  return g;
}
