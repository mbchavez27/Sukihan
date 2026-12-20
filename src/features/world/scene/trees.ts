import * as THREE from "three";
import { CITIES, ISLAND_OUTLINES } from "@/features/game-data";
import { seededRng } from "@/lib/rng";
import { LAND_HEIGHT, toPlane } from "./projection";

type Pt = { x: number; y: number };

function inside(p: Pt, ring: ReadonlyArray<Pt>): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if (!a || !b) continue;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

const CANOPY_COLORS = ["#5fa24a", "#74b552", "#4e9343", "#86c15e", "#6aa94c"] as const;
const BLOSSOM = "#f2a7b8";

/** Round low-poly trees, the odd blossom tree, and soft hills; placed from a fixed seed so every visit matches. */
export function createScenery(): THREE.Group {
  const rings = ISLAND_OUTLINES.map((r) => r.map(toPlane));
  const towns = CITIES.map((c) => toPlane([c.lon, c.lat]));
  const clearOfTowns = (p: Pt, gap: number) => towns.every((t) => Math.hypot(t.x - p.x, t.y - p.y) > gap);
  const rng = seededRng(2027);
  const trees: Pt[] = [], hills: Pt[] = [];
  for (const ring of rings) {
    const xs = ring.map((p) => p.x), ys = ring.map((p) => p.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    for (let i = 0; i < (x1 - x0) * (y1 - y0) * 0.35; i++) {
      const p = { x: x0 + rng() * (x1 - x0), y: y0 + rng() * (y1 - y0) };
      if (!inside(p, ring)) continue;
      if (rng() < 0.07) { if (clearOfTowns(p, 3)) hills.push(p); } else if (clearOfTowns(p, 1.3)) trees.push(p);
    }
  }

  const group = new THREE.Group();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3(), color = new THREE.Color();

  const canopy = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.34, 0), new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9 }), trees.length);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.07, 0.35, 5), new THREE.MeshStandardMaterial({ color: "#8a6142" }), trees.length);
  trees.forEach((p, i) => {
    const s = 0.75 + rng() * 0.6;
    trunks.setMatrixAt(i, m.compose(pos.set(p.x, LAND_HEIGHT + 0.15 + 0.17 * s, -p.y), q.identity(), sc.set(s, s, s)));
    canopy.setMatrixAt(i, m.compose(pos.set(p.x, LAND_HEIGHT + 0.15 + 0.5 * s, -p.y), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * 6), sc.set(s, s * (0.9 + rng() * 0.3), s)));
    canopy.setColorAt(i, color.set(rng() < 0.05 ? BLOSSOM : (CANOPY_COLORS[Math.floor(rng() * CANOPY_COLORS.length)] ?? "#5fa24a")));
  });
  canopy.castShadow = trunks.castShadow = true;

  const hillMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#7fb35a", flatShading: true }), hills.length);
  hills.forEach((p, i) => {
    const s = 0.8 + rng() * 0.9;
    hillMesh.setMatrixAt(i, m.compose(pos.set(p.x, LAND_HEIGHT + 0.1, -p.y), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * 3), sc.set(s * 1.3, s * (0.6 + rng() * 0.5), s)));
  });
  hillMesh.castShadow = hillMesh.receiveShadow = true;

  group.add(trunks, canopy, hillMesh);
  return group;
}
