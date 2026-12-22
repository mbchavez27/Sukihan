import * as THREE from "three";
import type { Seat, Spot, TableKind } from "../domain/layout";
import { createBanig, createCondiments } from "./carinderia";
import { createPlate } from "./food";
import { PALETTE, box, capsule, cyl, detail, keepLive, lathe, mat, part, slab, sphere } from "./kit";

/** A white monobloc: one moulded shell with a slotted back and splayed legs. */
function monobloc(): THREE.Group {
  const c = new THREE.Group(), m = mat(PALETTE.plasticWhite, { rough: 0.55 });
  part(c, box(0.38, 0.045, 0.37), m, 0, 0.365, 0.005);
  part(c, box(0.35, 0.05, 0.035, 0.016), m, 0, 0.335, 0.165);
  const back = new THREE.Group();
  back.position.set(0, 0.375, -0.165);
  back.rotation.x = -0.12;
  part(back, box(0.37, 0.085, 0.04), m, 0, 0.375, 0);
  for (const x of [-0.165, 0.165]) part(back, box(0.045, 0.38, 0.04), m, x, 0.19, 0);
  for (const x of [-0.085, 0, 0.085]) part(back, slab(0.05, 0.33, 0.02), m, x, 0.18, 0);
  c.add(back);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const leg = part(c, cyl(0.026, 0.019, 0.36, 6), m, x * 0.16, 0.18, z * 0.155);
    leg.rotation.set(z * -0.07, 0, x * 0.07);
  }
  return c;
}

/** A wooden chair: ladder back, padded seat, stretchers. */
function woodenChair(): THREE.Group {
  const c = new THREE.Group(), wood = mat(PALETTE.wood), dark = mat(PALETTE.darkWood);
  part(c, box(0.37, 0.04, 0.36), wood, 0, 0.36, 0);
  part(c, box(0.32, 0.04, 0.31), mat("#38a89a"), 0, 0.388, 0.005);
  for (const x of [-0.155, 0.155]) {
    part(c, box(0.04, 0.82, 0.04, 0.014), wood, x, 0.41, -0.16).rotation.x = -0.04;
    part(c, cyl(0.02, 0.016, 0.36, 6), wood, x, 0.18, 0.15);
    detail(() => { part(c, slab(0.02, 0.02, 0.3), dark, x, 0.15, 0); });
  }
  part(c, box(0.34, 0.08, 0.036, 0.014), wood, 0, 0.77, -0.175);
  for (const y of [0.52, 0.64]) part(c, box(0.3, 0.05, 0.036, 0.01), dark, 0, y, -0.168);
  return c;
}

/** One side of a booth: plinth, two seat cushions, a channel-tufted back and a brass rail. */
function bench(): THREE.Group {
  const b = new THREE.Group(), vinyl = mat(PALETTE.coral, { rough: 0.6 }), seam = mat("#c95d3d", { rough: 0.6 });
  part(b, box(1.16, 0.14, 0.4), mat(PALETTE.darkWood), 0, 0.07, 0);
  part(b, box(1.2, 0.2, 0.44), seam, 0, 0.23, 0);
  for (const x of [-0.3, 0.3]) part(b, box(0.59, 0.12, 0.45, 0.05), vinyl, x, 0.36, 0.005);
  part(b, box(1.22, 0.76, 0.1), seam, 0, 0.52, -0.26);
  for (let i = 0; i < 6; i++) part(b, box(0.196, 0.46, 0.09, 0.045), vinyl, -0.4975 + i * 0.199, 0.645, -0.2);
  part(b, box(1.24, 0.045, 0.13, 0.018), mat("#d2a64a", { rough: 0.35 }), 0, 0.905, -0.25);
  return b;
}

/** Spoon and fork on a napkin, and a glass of water, laid beside one seat. */
function setPlace(g: THREE.Group, x: number, z: number, facing: number): void {
  detail(() => {
    const place = new THREE.Group();
    const steel = mat(PALETTE.steel, { rough: 0.3 });
    part(place, slab(0.05, 0.005, 0.15), mat(PALETTE.white), -0.165, 0.002, 0);
    for (const dx of [-0.176, -0.156]) part(place, slab(0.007, 0.006, 0.09), steel, dx, 0.007, -0.02);
    part(place, sphere(0.014, 6), steel, -0.176, 0.008, 0.036).scale.set(0.8, 0.3, 1.2);
    part(place, slab(0.016, 0.006, 0.03), steel, -0.156, 0.007, 0.036);
    part(place, lathe([[0, 0], [0.021, 0], [0.027, 0.07], [0.022, 0.07], [0.02, 0.055], [0, 0.055]], 8), mat("#cfe9ee", { rough: 0.25 }), 0.155, 0, 0.055);
    place.position.set(x, 0.762, z);
    place.rotation.y = facing;
    g.add(place);
  });
}

/**
 * A dining table with its chairs or booth, plus one hidden plate per seat.
 * Plates are indexed like `seats` and shown while someone eats there.
 */
export function createTable(kind: TableKind, t: Spot, seats: ReadonlyArray<Seat>, seed: number): { group: THREE.Group; plates: THREE.Object3D[] } {
  const g = new THREE.Group();
  const plates: THREE.Object3D[] = [];
  if (kind === "booth") {
    part(g, box(1.12, 0.05, 0.72), mat("#e9d9bf", { rough: 0.55 }), 0, 0.73, 0);
    part(g, box(1.09, 0.035, 0.69, 0.012), mat("#d2a64a", { rough: 0.35 }), 0, 0.695, 0);
    part(g, lathe([[0.2, 0], [0.2, 0.025], [0.07, 0.06], [0.045, 0.14], [0.045, 0.58], [0.12, 0.69]], 10), mat(PALETTE.darkSteel, { rough: 0.4 }));
    for (const side of [-1, 1] as const) {
      const b = bench();
      b.position.z = side * 0.62;
      b.rotation.y = side < 0 ? 0 : Math.PI;
      g.add(b);
    }
  } else {
    const plastic = kind === "plastic";
    const top = mat(plastic ? PALETTE.plasticRed : PALETTE.wood, { rough: plastic ? 0.55 : 0.7 }), leg = mat(plastic ? PALETTE.plasticRed : PALETTE.darkWood);
    part(g, box(0.84, 0.045, 0.84), top, 0, 0.727, 0);
    part(g, box(0.74, 0.075, 0.74, 0.02), plastic ? top : leg, 0, 0.675, 0);
    if (plastic) {
      // An oilcloth with a red border.
      part(g, slab(0.8, 0.006, 0.8), mat("#fbf3e2"), 0, 0.752, 0);
      detail(() => { for (const k of [-0.36, 0.36]) { part(g, slab(0.8, 0.003, 0.025), mat("#e88a7a"), 0, 0.756, k); part(g, slab(0.025, 0.003, 0.8), mat("#e88a7a"), k, 0.7565, 0); } });
    } else detail(() => { for (const x of [-0.27, 0, 0.27]) part(g, slab(0.006, 0.002, 0.8), leg, x, 0.7505, 0); });
    for (const [x, z] of [[-0.34, -0.34], [0.34, -0.34], [-0.34, 0.34], [0.34, 0.34]] as const) part(g, cyl(0.034, 0.024, 0.69, 7), leg, x, 0.345, z);
  }
  // Every table gets the condiment tray; carinderia tables get woven banig mats at each seat.
  const tray = createCondiments();
  tray.position.y = 0.765;
  tray.rotation.y = kind === "booth" ? 0 : (seed % 4) * (Math.PI / 2);
  g.add(tray);
  for (const s of seats) {
    const dx = s.x - t.x, dz = s.z - t.z;
    const x = dx * (kind === "booth" ? 0.86 : 0.54), z = dz * (kind === "booth" ? 0.33 : 0.54);
    if (kind !== "booth") {
      const c = kind === "plastic" ? monobloc() : woodenChair();
      c.rotation.y = s.facing;
      c.position.set(dx, 0, dz);
      g.add(c);
      const banig = createBanig();
      banig.position.set(x, 0.757, z);
      banig.rotation.y = s.facing;
      g.add(banig);
      setPlace(g, x, z, s.facing);
    }
    const plate = createPlate();
    plate.position.set(x, kind === "booth" ? 0.757 : 0.761, z);
    plate.rotation.y = s.facing + Math.PI;
    plate.visible = false;
    g.add(keepLive(plate));
    plates.push(plate);
  }
  g.position.set(t.x, 0, t.z);
  return { group: g, plates };
}

/** A potted plant with arching leaves. */
export function createPlant(scale = 1): THREE.Group {
  const g = new THREE.Group();
  part(g, lathe([[0, 0], [0.11, 0], [0.155, 0.22], [0.175, 0.22], [0.175, 0.28], [0.145, 0.28], [0.14, 0.25], [0, 0.25]], 11), mat(PALETTE.pot));
  part(g, cyl(0.14, 0.14, 0.02, 10), mat("#5a4030"), 0, 0.25, 0);
  const greens = ["#5fa24a", "#74b552", "#4f8a34"];
  const ring = (n: number, reach: number, y: number, tilt: number, size: number, turn: number) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + turn, stem = new THREE.Group();
      stem.position.set(0, y, 0);
      stem.rotation.set(0, a, 0);
      part(stem, sphere(size, 7), mat(greens[i % 3] ?? PALETTE.leaf), 0, Math.cos(tilt) * reach, Math.sin(tilt) * reach).rotation.x = tilt;
      const leaf = stem.children[0];
      leaf?.scale.set(0.48, 1.5, 0.2);
      g.add(stem);
    }
  };
  ring(7, 0.24, 0.24, 1.05, 0.14, 0);
  ring(6, 0.27, 0.28, 0.62, 0.15, 0.4);
  ring(4, 0.27, 0.34, 0.24, 0.15, 0.2);
  part(g, capsule(0.03, 0.3, 6), mat("#4f8a34"), 0, 0.38, 0);
  g.scale.setScalar(scale);
  return g;
}
