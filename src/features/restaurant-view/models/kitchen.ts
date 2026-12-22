import * as THREE from "three";
import { PALETTE, bake, box, capsule, cyl, detail, dome, keepLive, lathe, mat, part, pyramid, slab, sphere, torus } from "./kit";

const STEEL = { rough: 0.32 } as const;
const steel = () => mat(PALETTE.steel, STEEL);
const darkSteel = () => mat(PALETTE.darkSteel, { rough: 0.4 });

/** A cooking pot with a rolled rim and two ear handles; its base sits at y = 0. */
export function createPot(r: number, h: number, color: string, fill?: string): THREE.Group {
  const g = new THREE.Group(), m = mat(color, { rough: 0.4 });
  part(g, lathe([[0, 0], [r * 0.82, 0], [r * 0.96, h * 0.14], [r, h * 0.5], [r, h], [r * 1.07, h], [r * 1.07, h * 1.06], [r * 0.92, h * 1.06], [r * 0.92, h * 0.8]], 12), m);
  if (fill) part(g, cyl(r * 0.93, r * 0.93, 0.012, 12), mat(fill), 0, h * 0.88, 0);
  for (const side of [-1, 1]) { const ear = part(g, torus(r * 0.24, r * 0.07, Math.PI), m, side * r * 1.0, h * 0.76, 0); ear.rotation.set(Math.PI / 2, 0, side * -Math.PI / 2); }
  return g;
}

function put(g: THREE.Group, child: THREE.Object3D, x: number, y: number, z: number): void {
  child.position.set(x, y, z);
  g.add(child);
}

function plateStack(g: THREE.Group, n: number, x: number, y: number, z: number): void {
  for (let i = 0; i < n; i++) part(g, lathe([[0, 0], [0.07, 0], [0.12, 0.022], [0.115, 0.026], [0, 0.012]], 12), mat(PALETTE.white), x, y + i * 0.014, z);
}

/** A gas range with an oven, a pot simmering and a pan. `userData.steam` marks where steam rises. */
export function createStation(seed: number): THREE.Group {
  const g = new THREE.Group(), ink = mat("#2f3236", { rough: 0.6 });
  part(g, box(0.86, 0.08, 0.52), ink, 0, 0.04, 0);
  part(g, box(0.9, 0.79, 0.6), steel(), 0, 0.465, 0);
  part(g, box(0.92, 0.045, 0.62, 0.015), darkSteel(), 0, 0.875, 0);
  part(g, box(0.92, 0.14, 0.04), steel(), 0, 0.95, -0.29);
  // Oven door with a window and a bar handle; knobs along the top.
  part(g, box(0.76, 0.42, 0.04), darkSteel(), 0, 0.36, 0.3);
  part(g, box(0.52, 0.2, 0.02, 0.01), mat("#3a2a22", { rough: 0.3 }), 0, 0.34, 0.322);
  part(g, cyl(0.014, 0.014, 0.64, 7), steel(), 0, 0.53, 0.35).rotation.z = Math.PI / 2;
  detail(() => {
    for (const x of [-0.3, 0.3]) part(g, slab(0.02, 0.02, 0.05), steel(), x, 0.53, 0.33);
    for (let i = 0; i < 5; i++) { part(g, cyl(0.03, 0.034, 0.03, 9), ink, -0.3 + i * 0.15, 0.71, 0.312).rotation.x = Math.PI / 2; part(g, slab(0.008, 0.03, 0.008), mat("#d9533f"), -0.3 + i * 0.15, 0.715, 0.33); }
  });
  // Burners and cast-iron grates.
  for (const x of [-0.2, 0.22]) {
    part(g, cyl(0.07, 0.08, 0.02, 10), ink, x, 0.905, 0);
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + Math.PI / 4; part(g, slab(0.13, 0.014, 0.016), ink, x + Math.cos(a) * 0.115, 0.935, Math.sin(a) * 0.115).rotation.y = -a; }
  }
  part(g, cyl(0.1, 0.1, 0.008, 10), mat("#ff7a3a", { emissive: "#ff5a1f" }), -0.2, 0.917, 0);
  put(g, createPot(0.155, 0.2, seed % 3 === 0 ? "#b9432f" : seed % 3 === 1 ? "#5b6670" : "#8a9298", seed % 2 ? PALETTE.sinigang : "#7a3b1e"), -0.2, 0.945, 0);
  detail(() => {
    for (let i = 0; i < 4; i++) part(g, sphere(0.024, 6), mat(["#c98a6a", PALETTE.greens, "#e48b2f", PALETTE.greens][i] ?? PALETTE.greens), -0.2 + Math.cos(i * 1.7) * 0.075, 1.125, Math.sin(i * 1.7) * 0.075).scale.y = 0.6;
    const ladle = part(g, cyl(0.008, 0.008, 0.3, 5), steel(), -0.13, 1.21, -0.07);
    ladle.rotation.set(-0.35, 0, -0.45);
  });
  part(g, lathe([[0, 0], [0.12, 0], [0.165, 0.05], [0.156, 0.052], [0.115, 0.012], [0, 0.012]], 13), mat("#33363a", { rough: 0.45 }), 0.22, 0.944, 0.03);
  part(g, capsule(0.017, 0.22, 7), mat(PALETTE.darkWood), 0.46, 0.99, 0.09).rotation.set(0, -0.25, Math.PI / 2 + 0.1);
  for (const [x, z, c] of [[0.19, 0.0, "#d98a3a"], [0.26, 0.05, "#c9742a"], [0.2, 0.08, PALETTE.greens]] as const) part(g, sphere(0.034, 6), mat(c), x, 0.972, z).scale.y = 0.55;
  g.userData.steam = new THREE.Vector3(-0.2, 1.2, 0);
  return g;
}

/** A little brass service bell. */
function bell(g: THREE.Group, x: number, y: number, z: number): void {
  const brass = mat("#e8c74a", { rough: 0.3 });
  part(g, cyl(0.062, 0.066, 0.018, 10), mat(PALETTE.ink), x, y + 0.009, z);
  part(g, dome(0.055, 0.5, 10), brass, x, y + 0.02, z);
  part(g, sphere(0.012, 5), brass, x, y + 0.08, z);
}

/** The pass window between kitchen and dining room, with plates waiting to go out. */
export function createPass(width: number): THREE.Group {
  const g = new THREE.Group();
  part(g, box(width, 0.95, 0.35), mat(PALETTE.cream), 0, 0.475, 0);
  part(g, box(width + 0.05, 0.05, 0.42), steel(), 0, 0.975, 0);
  for (let i = 0; i < 3; i++) plateStack(g, 1, -0.4 + i * 0.4, 1.0, 0);
  bell(g, width / 2 - 0.15, 1.0, 0);
  return g;
}

/** A heap of one ulam in a steel tray: chunks over sauce. */
function tray(g: THREE.Group, x: number, y: number, w: number, d: number, color: string, i: number): void {
  part(g, box(w, 0.055, d, 0.015), steel(), x, y, 0);
  part(g, slab(w - 0.03, 0.012, d - 0.03), mat(color), x, y + 0.028, 0);
  const lighter = `#${new THREE.Color(color).lerp(new THREE.Color("#fff0d0"), 0.22).getHexString()}`;
  for (let k = 0; k < 8; k++) part(g, sphere(0.043, 6), mat((k + i) % 3 ? color : lighter), x + ((k % 2) - 0.5) * w * 0.4, y + 0.038, -d * 0.36 + (k * d * 0.72) / 7).scale.set(1.1, 0.55, 1);
  detail(() => { for (let k = 0; k < 3; k++) part(g, sphere(0.014, 5), mat(PALETTE.greens), x + (k - 1) * 0.05, y + 0.066, (k - 1) * d * 0.25).scale.y = 0.5; });
}

/** Turo-turo display: a glass case of trays you point at. The heart of a carinderia. */
export function createTuroTuro(length: number): THREE.Group {
  const g = new THREE.Group(), wood = mat("#c79a62");
  part(g, box(length - 0.06, 0.08, 0.62), mat(PALETTE.darkWood), 0, 0.04, 0);
  part(g, box(length, 0.74, 0.68), mat("#e6d4b0"), 0, 0.43, 0);
  const panels = Math.round(length / 0.55);
  for (let i = 0; i < panels; i++) part(g, box(length / panels - 0.07, 0.52, 0.03, 0.014), wood, -length / 2 + ((i + 0.5) * length) / panels, 0.43, 0.345);
  part(g, box(length + 0.04, 0.05, 0.75), steel(), 0, 0.82, 0);
  const foods = [PALETTE.adobo, PALETTE.pancit, PALETTE.greens, PALETTE.sinigang, PALETTE.lechon, PALETTE.tomato, PALETTE.rice];
  const n = Math.max(3, Math.floor(length / 0.36));
  for (let i = 0; i < n; i++) tray(g, -length / 2 + 0.2 + (i * (length - 0.4)) / Math.max(1, n - 1), 0.872, 0.27, 0.5, foods[i % foods.length] ?? PALETTE.adobo, i);
  // Sneeze guard on steel posts.
  for (const x of [-length / 2 + 0.03, length / 2 - 0.03]) for (const z of [-0.33, 0.33]) part(g, cyl(0.014, 0.014, 0.44, 6), steel(), x, 1.06, z);
  for (const z of [-0.34, 0.34]) part(g, box(length, 0.025, 0.025), steel(), 0, 1.285, z);
  part(g, slab(length, 0.4, 0.012), mat("#cfe9ee", { opacity: 0.22 }), 0, 1.07, 0.34).castShadow = false;
  part(g, slab(length, 0.012, 0.68), mat("#cfe9ee", { opacity: 0.22 }), 0, 1.285, 0).castShadow = false;
  return g;
}

/** Order counter with a register and drinks. */
export function createOrderCounter(length: number): THREE.Group {
  const g = new THREE.Group();
  part(g, box(length, 1.0, 0.6), mat(PALETTE.wood), 0, 0.5, 0);
  part(g, box(length + 0.05, 0.06, 0.66), mat(PALETTE.cream), 0, 1.03, 0);
  createRegister(g, -length / 2 + 0.4, 1.06, 0);
  for (const [i, c] of [PALETTE.coral, "#f2c14e"].entries()) part(g, cyl(0.07, 0.055, 0.16, 10), mat(c), length / 2 - 0.5 - i * 0.2, 1.14, 0);
  return g;
}

/** A till with keys, a drawer and a lit display. */
export function createRegister(g: THREE.Group, x: number, y: number, z: number): void {
  const body = mat("#3b3f46", { rough: 0.6 });
  part(g, box(0.36, 0.08, 0.32), body, x, y + 0.04, z);
  part(g, box(0.32, 0.1, 0.2, 0.03), body, x, y + 0.12, z - 0.03).rotation.x = 0.35;
  part(g, box(0.2, 0.1, 0.05, 0.015), body, x, y + 0.24, z - 0.1);
  part(g, slab(0.16, 0.06, 0.01), mat("#9fe3dc", { emissive: "#6fd1c4" }), x, y + 0.245, z - 0.07);
  detail(() => {
    for (let i = 0; i < 8; i++) part(g, box(0.036, 0.02, 0.03, 0.006), mat(i === 7 ? "#d9533f" : "#f2f0ea"), x - 0.09 + (i % 4) * 0.06, y + 0.172 - Math.floor(i / 4) * 0.02, z - 0.02 + Math.floor(i / 4) * 0.05).rotation.x = 0.35;
    part(g, slab(0.1, 0.012, 0.012), steel(), x, y + 0.045, z + 0.164);
  });
}

/** Pickup shelf with bagged orders for delivery riders. */
export function createDock(): THREE.Group {
  const g = new THREE.Group();
  part(g, box(2.2, 1.1, 0.45), mat(PALETTE.wood), 0, 0.55, 0);
  for (let i = 0; i < 5; i++) part(g, box(0.25, 0.3, 0.2), mat(i % 2 ? "#e2704f" : "#f2c14e"), -0.8 + i * 0.4, 1.25, 0);
  return g;
}

/**
 * The wall between kitchen and dining room: a long serving window with a steel shelf,
 * a door with a round porthole on the right, and white tiles on the kitchen side.
 */
export function createKitchenWall(width: number, wall: { windowFrom: number; windowTo: number; doorX: number }, trim: string): THREE.Group {
  const g = new THREE.Group();
  const h = 1.9, t = 0.14, sill = 0.95, lintel = 1.6, doorW = 0.9;
  const paint = mat("#f3e6d4"), wood = mat(trim), panel = mat("#e6d3b8");
  const left = -width / 2, right = width / 2, doorFrom = wall.doorX - doorW / 2, doorTo = wall.doorX + doorW / 2;
  const block = (from: number, to: number, y0: number, y1: number) => {
    if (to - from <= 0.01) return;
    part(g, slab(to - from, y1 - y0, t), paint, (from + to) / 2, (y0 + y1) / 2, 0);
    if (y0 > 0) return;
    // Dado rail, panelling and skirting along the dining side.
    part(g, slab(to - from, 0.12, 0.03), wood, (from + to) / 2, 0.06, t / 2 + 0.012);
    detail(() => {
      const n = Math.max(1, Math.round((to - from) / 0.6)), w = (to - from) / n;
      for (let i = 0; i < n; i++) part(g, box(Math.max(0.05, w - 0.1), 0.5, 0.035, 0.012), panel, from + (i + 0.5) * w, 0.45, t / 2 + 0.004);
      part(g, slab(to - from, 0.035, 0.035), wood, (from + to) / 2, 0.78, t / 2 + 0.014);
    });
  };
  block(left, wall.windowFrom, 0, h);
  block(wall.windowTo, doorFrom, 0, h);
  block(doorTo, right, 0, h);
  block(wall.windowFrom, wall.windowTo, 0, sill);
  block(wall.windowFrom, wall.windowTo, lintel, h);
  block(doorFrom, doorTo, 1.75, h);
  part(g, box(width, 0.08, t + 0.06, 0.025), wood, 0, h, 0);
  // Frames around the window and the door.
  const mid = (wall.windowFrom + wall.windowTo) / 2, span = wall.windowTo - wall.windowFrom;
  part(g, box(span + 0.14, 0.07, t + 0.05, 0.015), wood, mid, lintel, 0);
  for (const x of [wall.windowFrom, wall.windowTo]) part(g, box(0.07, lintel - sill, t + 0.05, 0.015), wood, x, (sill + lintel) / 2, 0);
  for (const x of [doorFrom, doorTo]) part(g, box(0.06, 1.78, t + 0.05, 0.015), wood, x, 0.89, 0);
  part(g, box(doorW + 0.12, 0.07, t + 0.05, 0.015), wood, wall.doorX, 1.77, 0);
  // Kitchen-side tiles and the stainless serving shelf.
  for (const [from, to] of [[left, wall.windowFrom - 0.04], [wall.windowTo + 0.04, doorFrom - 0.04], [doorTo + 0.04, right]] as const) if (to - from > 0.05) part(g, slab(to - from, 0.9, 0.01), mat("#eef2f2", { rough: 0.6 }), (from + to) / 2, 1.1, -t / 2 - 0.006).castShadow = false;
  part(g, box(span + 0.1, 0.045, 0.55, 0.015), steel(), mid, sill + 0.025, 0);
  detail(() => {
    // Order slips clipped to a rail, and heat lamps over the shelf.
    part(g, slab(span * 0.6, 0.02, 0.02), steel(), mid, lintel - 0.06, t / 2 + 0.05);
    for (let i = 0; i < 5; i++) part(g, slab(0.09, 0.13, 0.006), mat(i % 2 ? "#fff8d8" : "#fbfbf7"), mid - span * 0.22 + i * span * 0.11, lintel - 0.13, t / 2 + 0.06).rotation.z = (i % 3 - 1) * 0.06;
  });
  plateStack(g, 4, wall.windowFrom + 0.2, sill + 0.05, 0.05);
  bell(g, wall.windowTo - 0.15, sill + 0.048, 0.15);
  // A swinging door, half open, with a porthole, a push plate and a kick plate.
  const door = new THREE.Group();
  part(door, box(doorW - 0.07, 1.7, 0.05), wood, doorW / 2, 0.86, 0);
  part(door, cyl(0.12, 0.12, 0.056, 14), mat("#bfe3ea", { emissive: "#9fd6e6" }), doorW / 2, 1.28, 0).rotation.x = Math.PI / 2;
  for (const z of [-0.028, 0.028]) {
    part(door, torus(0.13, 0.018), steel(), doorW / 2, 1.28, z);
    part(door, slab(doorW - 0.16, 0.22, 0.008), steel(), doorW / 2, 0.16, z);
    part(door, slab(0.09, 0.22, 0.008), steel(), doorW - 0.14, 0.92, z);
  }
  door.position.set(doorFrom, 0, 0);
  door.rotation.y = -0.6;
  // Merged on its own, so a swinging door stays two or three draw calls.
  bake(door);
  g.add(door);
  g.userData.door = keepLive(door);
  return g;
}

/** Back-of-house fixtures: a tall fridge, a sink, a prep table with a cutting board, and a pot shelf. */
export function createKitchenProp(kind: "fridge" | "sink" | "prep" | "shelf"): THREE.Group {
  const g = new THREE.Group();
  switch (kind) {
    case "fridge":
      part(g, box(0.8, 1.84, 0.6, 0.05), steel(), 0, 0.98, -0.02);
      for (const x of [-0.32, 0.32]) part(g, cyl(0.03, 0.03, 0.07, 6), mat(PALETTE.ink), x, 0.035, 0.18);
      part(g, box(0.77, 1.16, 0.06, 0.028), steel(), 0, 0.71, 0.3);
      part(g, box(0.77, 0.54, 0.06, 0.028), steel(), 0, 1.6, 0.3);
      for (const [y, h] of [[1.0, 0.42], [1.5, 0.24]] as const) part(g, capsule(0.018, h, 7), darkSteel(), 0.31, y, 0.36);
      detail(() => {
        // Fridge magnets and a shopping list.
        part(g, slab(0.14, 0.18, 0.004), mat("#fff8d8"), -0.14, 1.6, 0.333).rotation.z = 0.05;
        for (const [x, y, c] of [[-0.14, 1.68, "#d94a3a"], [0.06, 1.7, "#f2c14e"], [0.1, 1.56, "#5c9b3c"], [-0.24, 1.08, "#2f6f99"]] as const) part(g, sphere(0.022, 6), mat(c), x, y, 0.335).scale.z = 0.4;
      });
      break;
    case "sink":
      part(g, box(1.1, 0.8, 0.58), steel(), 0, 0.4, 0);
      part(g, box(1.14, 0.045, 0.62, 0.015), steel(), 0, 0.825, 0);
      part(g, box(1.14, 0.24, 0.035, 0.012), steel(), 0, 0.95, -0.295);
      part(g, box(0.62, 0.012, 0.4), darkSteel(), -0.18, 0.85, 0.02);
      part(g, slab(0.56, 0.01, 0.34), mat("#9fd6e6", { emissive: "#5fa8bd" }), -0.18, 0.855, 0.02);
      detail(() => { for (let i = 0; i < 9; i++) part(g, sphere(0.025 + (i % 3) * 0.01, 6), mat("#ffffff"), -0.36 + (i % 5) * 0.08, 0.862, 0.08 + (i % 2) * 0.05).scale.y = 0.7; });
      part(g, cyl(0.018, 0.022, 0.26, 7), steel(), -0.18, 0.97, -0.22);
      part(g, torus(0.075, 0.016, Math.PI), steel(), -0.18, 1.1, -0.145).rotation.y = Math.PI / 2;
      plateStack(g, 6, 0.36, 0.85, 0.05);
      break;
    case "prep":
      part(g, box(1.6, 0.05, 0.6, 0.015), steel(), 0, 0.9, 0);
      part(g, box(1.46, 0.035, 0.5, 0.012), steel(), 0, 0.28, 0);
      for (const x of [-0.75, 0.75]) for (const z of [-0.25, 0.25]) part(g, cyl(0.022, 0.022, 0.88, 7), darkSteel(), x, 0.44, z);
      part(g, box(0.5, 0.035, 0.32, 0.014), mat(PALETTE.wood), -0.3, 0.942, 0.02);
      part(g, sphere(0.055, 8), mat(PALETTE.tomato), -0.44, 1.0, 0.06).scale.y = 0.85;
      detail(() => {
        part(g, sphere(0.014, 4), mat(PALETTE.greens), -0.44, 1.05, 0.06);
        for (let i = 0; i < 5; i++) part(g, cyl(0.022, 0.022, 0.008, 8), mat(i % 2 ? "#e48b2f" : "#f0a04a"), -0.33 + i * 0.035, 0.968, 0.07 - (i % 2) * 0.03);
        part(g, slab(0.17, 0.007, 0.04), steel(), -0.2, 0.968, -0.06).rotation.y = 0.35;
        part(g, box(0.1, 0.02, 0.026, 0.008), mat(PALETTE.ink), -0.075, 0.97, -0.105).rotation.y = 0.35;
        for (let i = 0; i < 3; i++) part(g, sphere(0.045, 7), mat(["#c79a62", "#b48ad6", "#d9b46a"][i] ?? "#c79a62"), 0.62 + (i % 2) * 0.07, 0.965, -0.1 + i * 0.075);
      });
      for (let i = 0; i < 5; i++) { const l = part(g, sphere(0.05, 6), mat(i % 2 ? PALETTE.greens : "#74b552"), -0.42 + i * 0.022, 0.985, -0.07 + (i % 2) * 0.03); l.scale.set(0.8, 0.5, 1.2); l.rotation.y = i; }
      part(g, lathe([[0, 0], [0.07, 0], [0.13, 0.08], [0.16, 0.12], [0.15, 0.122], [0.11, 0.06], [0, 0.04]], 12), steel(), 0.32, 0.925, 0.02);
      part(g, sphere(0.11, 8), mat("#f3e6cf"), 0.32, 1.0, 0.02).scale.y = 0.45;
      put(g, createPot(0.16, 0.2, "#8a9298"), -0.35, 0.3, 0);
      part(g, box(0.4, 0.2, 0.32), mat("#c79a62"), 0.3, 0.4, 0);
      break;
    case "shelf":
      for (const y of [1.2, 1.6]) {
        part(g, box(0.92, 0.04, 0.35, 0.014), mat(PALETTE.wood), 0, y, 0);
        for (const x of [-0.36, 0.36]) part(g, slab(0.025, 0.1, 0.24), darkSteel(), x, y - 0.06, -0.04);
      }
      for (let i = 0; i < 3; i++) put(g, createPot(0.105, 0.13, ["#8a4b33", "#5b6670", "#b9432f"][i] ?? "#5b6670"), -0.29 + i * 0.29, 1.62, 0);
      for (let i = 0; i < 5; i++) {
        const c = ["#f2c14e", "#e2704f", "#7bb662", "#f2f0ea", "#a8641c"][i] ?? "#f2c14e";
        part(g, lathe([[0, 0], [0.058, 0], [0.062, 0.02], [0.062, 0.13], [0.045, 0.155]], 9), mat(c, { rough: 0.4 }), -0.35 + i * 0.175, 1.22, 0);
        part(g, cyl(0.05, 0.05, 0.03, 9), mat(PALETTE.darkWood), -0.35 + i * 0.175, 1.385, 0);
        detail(() => { part(g, slab(0.07, 0.05, 0.004), mat(PALETTE.white), -0.35 + i * 0.175, 1.3, 0.062); });
      }
      break;
  }
  return g;
}

/** An extractor hood that hangs over a stove. */
export function createHood(): THREE.Group {
  const g = new THREE.Group();
  part(g, box(0.96, 0.07, 0.66, 0.015), steel(), 0, 1.93, 0);
  part(g, pyramid(0.64, 0.2, 4, 0.25), steel(), 0, 2.06, -0.02).rotation.y = Math.PI / 4;
  part(g, box(0.3, 0.32, 0.3, 0.015), steel(), 0, 2.28, -0.02);
  detail(() => { part(g, slab(0.8, 0.012, 0.5), darkSteel(), 0, 1.892, 0); part(g, box(0.97, 0.02, 0.67, 0.005), mat("#d2a64a", { rough: 0.35 }), 0, 1.955, 0); });
  return g;
}
