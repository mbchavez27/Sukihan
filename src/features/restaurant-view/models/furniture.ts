import * as THREE from "three";
import type { Seat, Spot, TableKind } from "../domain/layout";
import { createBanig, createCondiments } from "./carinderia";
import { PALETTE, box, cyl, keepLive, mat, part, sphere } from "./kit";


function chair(kind: Exclude<TableKind, "booth">, facing: number): THREE.Group {
  const c = new THREE.Group();
  if (kind === "plastic") {
    const m = mat(PALETTE.plasticWhite);
    part(c, box(0.36, 0.05, 0.36), m, 0, 0.36, 0);
    part(c, box(0.36, 0.38, 0.04), m, 0, 0.56, -0.17);
    for (const [x, z] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]] as const) part(c, cyl(0.02, 0.03, 0.36, 5), m, x, 0.18, z);
  } else {
    const wood = mat(PALETTE.wood);
    part(c, box(0.34, 0.05, 0.34), wood, 0, 0.38, 0);
    part(c, box(0.34, 0.42, 0.05), wood, 0, 0.6, -0.15);
    for (const [x, z] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]] as const) part(c, box(0.04, 0.38, 0.04), wood, x, 0.19, z);
  }
  c.rotation.y = facing;
  return c;
}

/**
 * A dining table with its chairs or booth, plus one hidden plate per seat.
 * Plates are indexed like `seats` and shown while someone eats there.
 */
const FOOD_QUAD = new THREE.PlaneGeometry(0.3, 0.3);

export function createTable(kind: TableKind, t: Spot, seats: ReadonlyArray<Seat>, _seed: number): { group: THREE.Group; plates: THREE.Object3D[] } {
  const g = new THREE.Group();
  const plates: THREE.Object3D[] = [];
  if (kind === "booth") {
    part(g, box(1.1, 0.06, 0.7), mat("#e9d9bf"), 0, 0.72, 0);
    part(g, cyl(0.05, 0.08, 0.7, 6), mat(PALETTE.darkSteel), 0, 0.35, 0);
    const vinyl = mat(PALETTE.coral);
    for (const side of [-1, 1] as const) {
      part(g, box(1.2, 0.42, 0.42), vinyl, 0, 0.21, side * 0.62);
      part(g, box(1.2, 0.55, 0.14), vinyl, 0, 0.62, side * 0.86);
    }
  } else {
    const top = kind === "plastic" ? mat(PALETTE.plasticRed) : mat(PALETTE.wood);
    part(g, box(0.82, 0.05, 0.82), top, 0, 0.72, 0);
    if (kind === "plastic") part(g, box(0.84, 0.01, 0.84), mat("#f3e3c4"), 0, 0.75, 0);
    for (const [x, z] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]] as const) part(g, cyl(0.03, 0.03, 0.7, 5), mat(kind === "plastic" ? PALETTE.plasticRed : PALETTE.darkWood), x, 0.35, z);
  }
  // Every table gets the condiment tray; carinderia tables get woven banig mats at each seat.
  const tray = createCondiments();
  tray.position.set(0, kind === "booth" ? 0.76 : 0.76, 0);
  tray.rotation.y = (_seed % 4) * (Math.PI / 2);
  g.add(tray);
  seats.forEach((s) => {
    if (kind !== "booth") { const c = chair(kind, s.facing); c.position.set(s.x - t.x, 0, s.z - t.z); g.add(c); }
    const plate = new THREE.Group();
    part(plate, cyl(0.13, 0.1, 0.025, 12), mat(PALETTE.white), 0, 0, 0);
    // The food is a flat pixel-art sprite on the plate; the crowd swaps in the dish each guest ordered.
    const food = new THREE.Mesh(FOOD_QUAD, new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.5, toneMapped: false }));
    food.rotation.x = -Math.PI / 2;
    food.position.y = 0.016;
    plate.add(food);
    plate.userData.food = food;
    const inward = 0.55;
    plate.position.set((s.x - t.x) * inward, 0.77, (s.z - t.z) * inward);
    if (kind !== "booth") {
      const mat = createBanig();
      mat.position.set(plate.position.x, 0.758, plate.position.z);
      mat.rotation.z = s.facing;
      g.add(mat);
    }
    plate.visible = false;
    keepLive(plate);
    g.add(plate);
    plates.push(plate);
  });
  g.position.set(t.x, 0, t.z);
  return { group: g, plates };
}

export function createPlant(scale = 1): THREE.Group {
  const g = new THREE.Group();
  part(g, cyl(0.16, 0.12, 0.28, 8), mat(PALETTE.pot), 0, 0.14, 0);
  part(g, sphere(0.26, 6), mat(PALETTE.leaf), 0, 0.46, 0);
  part(g, sphere(0.18, 6), mat("#74b552"), 0.12, 0.62, 0.05);
  g.scale.setScalar(scale);
  return g;
}
