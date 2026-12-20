import * as THREE from "three";
import { PALETTE, box, cyl, keepLive, mat, part, sphere } from "./kit";

/** A stove with a pot and a pan. `userData.steam` marks where steam rises. */
export function createStation(seed: number): THREE.Group {
  const g = new THREE.Group();
  part(g, box(0.9, 0.85, 0.6), mat(PALETTE.steel, { rough: 0.4 }), 0, 0.425, 0);
  part(g, box(0.9, 0.05, 0.6), mat(PALETTE.darkSteel, { rough: 0.4 }), 0, 0.87, 0);
  part(g, cyl(0.12, 0.12, 0.01, 10), mat("#ff7a3a", { emissive: "#ff5a1f" }), -0.2, 0.9, 0);
  part(g, cyl(0.15, 0.13, 0.24, 10), mat(seed % 2 ? "#5b6670" : "#8a4b33", { rough: 0.5 }), -0.2, 1.02, 0);
  part(g, cyl(0.15, 0.15, 0.02, 10), mat(PALETTE.sinigang), -0.2, 1.13, 0);
  part(g, cyl(0.16, 0.13, 0.05, 10), mat("#333"), 0.22, 0.92, 0.05);
  part(g, box(0.25, 0.02, 0.03), mat(PALETTE.darkWood), 0.45, 0.92, 0.05);
  part(g, box(0.8, 0.1, 0.05), mat(PALETTE.darkSteel), 0, 0.3, 0.31);
  g.userData.steam = new THREE.Vector3(-0.2, 1.2, 0);
  return g;
}

/** The pass window between kitchen and dining room, with plates waiting to go out. */
export function createPass(width: number): THREE.Group {
  const g = new THREE.Group();
  part(g, box(width, 0.95, 0.35), mat(PALETTE.cream), 0, 0.475, 0);
  part(g, box(width + 0.05, 0.06, 0.42), mat(PALETTE.steel, { rough: 0.4 }), 0, 0.98, 0);
  for (let i = 0; i < 3; i++) part(g, cyl(0.12, 0.1, 0.03, 10), mat(PALETTE.white), -0.4 + i * 0.4, 1.03, 0);
  part(g, sphere(0.06, 6), mat("#e8c74a", { emissive: "#ffcf6b" }), width / 2 - 0.15, 1.08, 0);
  return g;
}

/** Turo-turo display: a glass case of trays you point at. The heart of a carinderia. */
export function createTuroTuro(length: number): THREE.Group {
  const g = new THREE.Group();
  part(g, box(length, 0.8, 0.7), mat("#e6d4b0"), 0, 0.4, 0);
  part(g, box(length, 0.05, 0.72), mat(PALETTE.steel, { rough: 0.3 }), 0, 0.82, 0);
  const foods = [PALETTE.adobo, PALETTE.pancit, PALETTE.greens, PALETTE.sinigang, PALETTE.lechon, PALETTE.tomato, PALETTE.rice, PALETTE.pancit];
  const n = Math.max(3, Math.floor(length / 0.32));
  for (let i = 0; i < n; i++) {
    const x = -length / 2 + 0.2 + (i * (length - 0.4)) / Math.max(1, n - 1);
    part(g, box(0.26, 0.06, 0.5), mat(PALETTE.steel, { rough: 0.3 }), x, 0.88, 0);
    part(g, box(0.22, 0.05, 0.44), mat(foods[i % foods.length] ?? PALETTE.adobo), x, 0.92, 0);
  }
  part(g, box(length, 0.38, 0.02), mat("#cfe9ee", { opacity: 0.35 }), 0, 1.08, 0.34);
  part(g, box(length, 0.02, 0.7), mat("#cfe9ee", { opacity: 0.35 }), 0, 1.27, 0);
  part(g, cyl(0.2, 0.18, 0.3, 10), mat(PALETTE.steel, { rough: 0.3 }), length / 2 - 0.25, 1.0, -0.1);
  return g;
}

/** Order counter with a register and a menu board above it. */
export function createOrderCounter(length: number): THREE.Group {
  const g = new THREE.Group();
  part(g, box(length, 1.0, 0.6), mat(PALETTE.wood), 0, 0.5, 0);
  part(g, box(length + 0.05, 0.06, 0.66), mat(PALETTE.cream), 0, 1.03, 0);
  part(g, box(0.3, 0.2, 0.25), mat(PALETTE.ink), -length / 2 + 0.4, 1.16, 0);
  part(g, box(0.22, 0.14, 0.02), mat("#9be0c9", { emissive: "#4fd1a8" }), -length / 2 + 0.4, 1.2, 0.13);
  part(g, cyl(0.07, 0.06, 0.16, 8), mat(PALETTE.coral), length / 2 - 0.5, 1.14, 0);
  part(g, cyl(0.07, 0.06, 0.16, 8), mat("#f2c14e"), length / 2 - 0.7, 1.14, 0);
  return g;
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
  const paint = mat("#f3e6d4"), tile = mat("#eef2f2"), wood = mat(trim);
  const left = -width / 2, right = width / 2, doorFrom = wall.doorX - doorW / 2, doorTo = wall.doorX + doorW / 2;
  const block = (from: number, to: number, y0: number, y1: number, m: THREE.Material) => {
    if (to - from <= 0.01) return;
    part(g, box(to - from, y1 - y0, t), m, (from + to) / 2, (y0 + y1) / 2, 0);
  };
  // Full-height pieces, the window opening (low wall + lintel), and the doorway's lintel.
  block(left, wall.windowFrom, 0, h, paint);
  block(wall.windowTo, doorFrom, 0, h, paint);
  block(doorTo, right, 0, h, paint);
  block(wall.windowFrom, wall.windowTo, 0, sill, paint);
  block(wall.windowFrom, wall.windowTo, lintel, h, paint);
  block(doorFrom, doorTo, 1.75, h, paint);
  part(g, box(width, 0.08, t + 0.04), wood, 0, h, 0);
  // Kitchen-side tiles and the stainless serving shelf.
  part(g, box(width, 0.7, 0.01), tile, 0, 1.25, -t / 2 - 0.01).castShadow = false;
  part(g, box(wall.windowTo - wall.windowFrom + 0.1, 0.05, 0.55), mat(PALETTE.steel, { rough: 0.35 }), (wall.windowFrom + wall.windowTo) / 2, sill + 0.03, 0);
  part(g, sphere(0.06, 6), mat("#e8c74a", { emissive: "#ffcf6b" }), wall.windowTo - 0.15, sill + 0.12, 0.15);
  // A swinging door, half open, with a porthole.
  const door = new THREE.Group();
  part(door, box(doorW - 0.05, 1.7, 0.05), wood, doorW / 2, 0.85, 0);
  part(door, cyl(0.12, 0.12, 0.06, 12), mat("#bfe3ea", { emissive: "#9fd6e6" }), doorW / 2, 1.25, 0).rotation.x = Math.PI / 2;
  door.position.set(doorFrom, 0, 0);
  door.rotation.y = -0.6;
  g.add(door);
  g.userData.door = keepLive(door);
  return g;
}

/** Back-of-house fixtures: a tall fridge, a sink, a prep table with a cutting board, and a pot shelf. */
export function createKitchenProp(kind: "fridge" | "sink" | "prep" | "shelf"): THREE.Group {
  const g = new THREE.Group();
  switch (kind) {
    case "fridge":
      part(g, box(0.8, 1.9, 0.65), mat(PALETTE.steel, { rough: 0.3 }), 0, 0.95, 0);
      part(g, box(0.04, 0.6, 0.04), mat(PALETTE.darkSteel), 0.32, 1.2, 0.34);
      part(g, box(0.78, 0.02, 0.02), mat(PALETTE.darkSteel), 0, 1.3, 0.33);
      break;
    case "sink":
      part(g, box(1.1, 0.85, 0.6), mat(PALETTE.steel, { rough: 0.35 }), 0, 0.425, 0);
      part(g, box(0.7, 0.04, 0.4), mat("#9fd6e6", { emissive: "#7fc4d8" }), 0, 0.86, 0);
      part(g, cyl(0.02, 0.02, 0.35, 6), mat(PALETTE.darkSteel), 0, 1.0, -0.22);
      for (let i = 0; i < 3; i++) part(g, cyl(0.12, 0.1, 0.03, 10), mat(PALETTE.white), 0.35, 0.9 + i * 0.035, 0.1);
      break;
    case "prep":
      part(g, box(1.6, 0.05, 0.6), mat(PALETTE.steel, { rough: 0.35 }), 0, 0.9, 0);
      for (const x of [-0.75, 0.75]) for (const z of [-0.25, 0.25]) part(g, box(0.04, 0.9, 0.04), mat(PALETTE.darkSteel), x, 0.45, z);
      part(g, box(0.45, 0.03, 0.3), mat(PALETTE.wood), -0.3, 0.94, 0);
      part(g, sphere(0.07, 6), mat(PALETTE.tomato), -0.25, 0.99, 0);
      part(g, sphere(0.06, 6), mat(PALETTE.greens), -0.4, 0.98, 0.05);
      part(g, cyl(0.15, 0.12, 0.12, 10), mat(PALETTE.steel, { rough: 0.3 }), 0.35, 0.98, 0);
      break;
    case "shelf":
      part(g, box(0.9, 0.04, 0.35), mat(PALETTE.wood), 0, 1.6, 0);
      part(g, box(0.9, 0.04, 0.35), mat(PALETTE.wood), 0, 1.2, 0);
      for (let i = 0; i < 3; i++) part(g, cyl(0.11, 0.1, 0.16, 10), mat(i % 2 ? "#5b6670" : "#8a4b33", { rough: 0.5 }), -0.28 + i * 0.28, 1.7, 0);
      for (let i = 0; i < 4; i++) part(g, box(0.12, 0.2, 0.12), mat(["#f2c14e", "#e2704f", "#7bb662", "#f2f0ea"][i] ?? "#f2c14e"), -0.33 + i * 0.22, 1.32, 0);
      break;
  }
  return g;
}

/** An extractor hood that hangs over a stove. */
export function createHood(): THREE.Group {
  const g = new THREE.Group();
  part(g, box(0.95, 0.12, 0.65), mat(PALETTE.steel, { rough: 0.3 }), 0, 1.95, 0);
  part(g, box(0.3, 0.35, 0.3), mat(PALETTE.steel, { rough: 0.3 }), 0, 2.2, -0.1);
  return g;
}
