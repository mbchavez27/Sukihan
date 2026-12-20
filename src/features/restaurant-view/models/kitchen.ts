import * as THREE from "three";
import { PALETTE, box, cyl, mat, part, sphere } from "./kit";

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
