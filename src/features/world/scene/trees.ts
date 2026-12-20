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

/** Scattered low-poly palms and hills, placed once from a fixed seed so the map looks the same every visit. */
export function createScenery(): THREE.Group {
  const rings = ISLAND_OUTLINES.map((r) => r.map(toPlane));
  const towns = CITIES.map((c) => toPlane([c.lon, c.lat]));
  const clearOfTowns = (p: Pt, gap: number) => towns.every((t) => Math.hypot(t.x - p.x, t.y - p.y) > gap);
  const rng = seededRng(2027);
  const trees: Pt[] = [], hills: Pt[] = [];
  for (const ring of rings) {
    const xs = ring.map((p) => p.x), ys = ring.map((p) => p.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const area = (x1 - x0) * (y1 - y0);
    for (let i = 0; i < area * 0.35; i++) {
      const p = { x: x0 + rng() * (x1 - x0), y: y0 + rng() * (y1 - y0) };
      if (!inside(p, ring)) continue;
      if (rng() < 0.08) { if (clearOfTowns(p, 3)) hills.push(p); } else if (clearOfTowns(p, 1.3)) trees.push(p);
    }
  }
  const group = new THREE.Group();
  const matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), scale = new THREE.Vector3(), pos = new THREE.Vector3();

  const treeMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(0.28, 0.9, 5), new THREE.MeshStandardMaterial({ color: "#2f7d43", flatShading: true }), trees.length);
  trees.forEach((p, i) => {
    const s = 0.7 + rng() * 0.6;
    matrix.compose(pos.set(p.x, LAND_HEIGHT + 0.15 + 0.45 * s, -p.y), q, scale.set(s, s, s));
    treeMesh.setMatrixAt(i, matrix);
  });
  treeMesh.castShadow = true;

  const hillMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(1.0, 1.3, 6), new THREE.MeshStandardMaterial({ color: "#5d8f4e", flatShading: true }), hills.length);
  hills.forEach((p, i) => {
    const s = 0.6 + rng() * 0.9;
    matrix.compose(pos.set(p.x, LAND_HEIGHT + 0.7 * s, -p.y), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * 3), scale.set(s, s * (0.7 + rng() * 0.6), s));
    hillMesh.setMatrixAt(i, matrix);
  });
  hillMesh.castShadow = true;
  hillMesh.receiveShadow = true;
  group.add(treeMesh, hillMesh);
  return group;
}
