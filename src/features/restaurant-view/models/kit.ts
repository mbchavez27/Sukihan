import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { QualityLevel } from "@/lib/graphics-settings";
import { QUALITY } from "../domain/quality";

/** Shared toy-smooth materials and geometries. Every model in the diorama reuses these, so a busy floor stays cheap. */
const materials = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: string, opts: { emissive?: string; rough?: number; opacity?: number } = {}): THREE.MeshStandardMaterial {
  const key = `${color}|${opts.emissive ?? ""}|${opts.rough ?? ""}|${opts.opacity ?? ""}`;
  let m = materials.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.8, emissive: opts.emissive ?? "#000000", emissiveIntensity: opts.emissive ? 0.9 : 0, transparent: opts.opacity !== undefined, opacity: opts.opacity ?? 1, depthWrite: opts.opacity === undefined });
    materials.set(key, m);
  }
  return m;
}

let level: QualityLevel = "high";
/** Things seen from far away (the street) use fewer segments than what's on your floor. */
let far = false;
let geometries = new Map<string, THREE.BufferGeometry>();
const onQualityChange: Array<() => void> = [];

/** Runs when the quality changes, for modules that keep their own merged geometry. */
export function whenQualityChanges(drop: () => void): void { onQualityChange.push(drop); }

export const modelQuality = (): QualityLevel => level;

/** Sets how detailed models built from now on are. What's already built keeps its look until it's rebuilt. */
export function setModelQuality(next: QualityLevel): void {
  if (next === level) return;
  level = next;
  // Freed geometry that is still on screen for a moment is simply uploaded again.
  for (const g of geometries.values()) g.dispose();
  geometries = new Map();
  for (const drop of onQualityChange) drop();
}

/** Builds something that is only ever seen from a distance. */
export function atDistance<T>(build: () => T): T {
  const was = far;
  far = true;
  try { return build(); } finally { far = was; }
}

/** Adds small parts that Low leaves out. */
export function detail(build: () => void): void { if (QUALITY[level].extras) build(); }

/** Segments for a round shape drawn with about `seg` of them. Tiny shapes stay as they are: nobody can see the difference. */
export function segments(seg: number, radius: number): number {
  if (radius < 0.03) return seg;
  const spec = QUALITY[level];
  // Far away, only the drop to Low counts; the climb to High would go unseen.
  return Math.max(5, Math.round(seg * (far ? Math.min(1, spec.roundness) : spec.roundness)));
}

function cached<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  const k = far ? `far ${key}` : key;
  let g = geometries.get(k);
  if (!g) { g = make(); geometries.set(k, g); }
  return g as T;
}

/** A plain box with sharp edges, for tiles, panes and anything too thin to round. */
export const slab = (w: number, h: number, d: number) => cached(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));

/** A box with soft toy edges (sharp on Low). `soft` is the corner radius; it shrinks to fit thin boxes. */
export function box(w: number, h: number, d: number, soft = 0.035): THREE.BufferGeometry {
  const thin = Math.min(w, h, d);
  const wide = Math.max(w, h, d), corner = QUALITY[level].corner - (far || wide < 0.12 ? 1 : 0);
  if (corner <= 0 || thin < 0.035) return slab(w, h, d);
  // Slim or small pieces get by with a single bevel even on High.
  const seg = wide < 0.3 || thin < 0.12 ? 1 : corner;
  return cached(`r${w},${h},${d},${soft}`, () => new RoundedBoxGeometry(w, h, d, seg, Math.min(soft, thin * 0.42)));
}
export const cyl = (rt: number, rb: number, h: number, seg = 10) => cached(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, segments(seg, Math.max(rt, rb))));
export const sphere = (r: number, seg = 8) => cached(`s${r},${seg}`, () => { const n = r < 0.03 ? Math.min(seg, [4, 5, 7][QUALITY[level].corner] ?? 5) : segments(seg, r); return new THREE.SphereGeometry(r, n, Math.max(r < 0.03 ? 3 : 4, Math.round(n * 0.7))); });
/** The top part of a ball: hair, domes, lids, umbrellas. `reach` is how far down it goes, 0.5 being half. */
export const dome = (r: number, reach = 0.5, seg = 10) => cached(`d${r},${reach},${seg}`, () => { const n = segments(seg, r); return new THREE.SphereGeometry(r, n, Math.max(3, Math.round(n * 0.5)), 0, Math.PI * 2, 0, Math.PI * reach); });
export const torus = (r: number, t: number, arc = Math.PI * 2) => cached(`t${r},${t},${arc}`, () => new THREE.TorusGeometry(r, t, r < 0.06 ? 4 : 6, Math.max(5, Math.round((segments(12, r) * arc) / (Math.PI * 2))), arc));
/** A pill standing up; `h` is the full height including the round ends. */
export const capsule = (r: number, h: number, seg = 8) => cached(`p${r},${h},${seg}`, () => new THREE.CapsuleGeometry(r, Math.max(0.001, h - r * 2), QUALITY[level].corner + 1, segments(seg, r)));
/** A cone with flat, crisp faces: roofs, hoods, star points. `rt` cuts the tip off. */
export const pyramid = (r: number, h: number, sides = 4, rt = 0) => cached(`y${r},${h},${sides},${rt}`, () => {
  const g = new THREE.CylinderGeometry(rt, r, h, sides).toNonIndexed();
  g.computeVertexNormals();
  return g;
});
/** A turned shape (pots, bowls, bottles, shades) from [radius, height] pairs, bottom to top. */
export const lathe = (profile: ReadonlyArray<readonly [number, number]>, seg = 10) =>
  cached(`l${profile.join(";")},${seg}`, () => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments(seg, Math.max(...profile.map(([r]) => r)))));

/** A curved sheet hugging the front (+z) of something round: aprons, bibs, labels. `arc` is how far around it goes. */
export const wrapped = (rt: number, rb: number, h: number, arc: number) =>
  cached(`w${rt},${rb},${h},${arc}`, () => new THREE.CylinderGeometry(rt, rb, h, segments(6, rb), 1, true, -arc / 2, arc));

/** Adds a mesh to a parent at a position; returns the mesh for further tweaks. */
export function part(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export const PALETTE = {
  ink: "#2b2622", cream: "#fbf3e2", paper: "#f3ecdc", wood: "#b7814f", darkWood: "#7a5135", steel: "#c9cdd1", darkSteel: "#6f767d",
  white: "#fbfbf7", plasticRed: "#d9533f", plasticWhite: "#f2f0ea", coral: "#e2704f", leaf: "#5fa24a", pot: "#c9744a",
  rice: "#fbfaf2", adobo: "#7a4a2a", pancit: "#e8b84a", greens: "#5c9b3c", sinigang: "#c99a5a", lechon: "#b5562a", tomato: "#d94a3a",
} as const;

/** What merged models are drawn with: colours live on the vertices. */
const BAKED = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
/** Steel, chrome and glaze. Kept apart so metal still shines after merging. */
const BAKED_SHINY = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 });

/** Bulbs, lit panes and screens: they keep their brightness whatever the light does. */
const BAKED_GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
/** Low lights everything with this much simpler material: weak devices spend most of a frame on per-pixel light. */
const BAKED_SIMPLE = new THREE.MeshLambertMaterial({ vertexColors: true });
type Finish = "matte" | "shiny" | "glow";

/** The material for a merged model at the current quality. */
export function bakedMaterial(finish: Finish = "matte"): THREE.Material {
  if (finish === "glow") return BAKED_GLOW;
  if (level === "low") return BAKED_SIMPLE;
  return finish === "shiny" ? BAKED_SHINY : BAKED;
}

/** Gives metal something to reflect, or nothing (Low). */
export function setReflections(env: THREE.Texture | null): void {
  BAKED_SHINY.envMap = env;
  BAKED_SHINY.envMapIntensity = 0.55;
  BAKED_SHINY.metalness = env ? 0.45 : 0;
  BAKED_SHINY.needsUpdate = true;
}

/** Leaves this object (and everything under it) out of `bake`: things that move, blink or change. */
export function keepLive<T extends THREE.Object3D>(o: T): T {
  o.userData.dynamic = true;
  return o;
}

const isPlain = (m: THREE.Material | THREE.Material[]): m is THREE.MeshStandardMaterial =>
  m instanceof THREE.MeshStandardMaterial && !m.map && !m.transparent;

interface Piece { readonly mesh: THREE.Mesh; readonly geometry: THREE.BufferGeometry; readonly finish: Finish }

/** Every plain, solid mesh under `root` as geometry in the root's space, coloured per vertex. */
function collect(root: THREE.Object3D): Piece[] {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert(), m = new THREE.Matrix4();
  const pieces: Piece[] = [];
  const walk = (o: THREE.Object3D): void => {
    if (o !== root && o.userData.dynamic) return;
    if (o instanceof THREE.Mesh && !(o instanceof THREE.SkinnedMesh) && o !== root && !o.userData.baked && isPlain(o.material) && o.geometry.attributes.normal) {
      const g: THREE.BufferGeometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
      g.applyMatrix4(m.multiplyMatrices(toRoot, o.matrixWorld));
      const n = g.attributes.position?.count ?? 0, glows = o.material.emissiveIntensity > 0, colors = new Float32Array(n * 3);
      const c = glows ? o.material.color.clone().multiplyScalar(0.35).add(o.material.emissive.clone().multiplyScalar(0.55)) : o.material.color;
      for (let i = 0; i < n; i++) { colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b; }
      g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      pieces.push({ mesh: o, geometry: g, finish: glows ? "glow" : level !== "low" && o.material.roughness < 0.5 ? "shiny" : "matte" });
    }
    for (const child of o.children) walk(child);
  };
  walk(root);
  return pieces;
}

function merge(list: ReadonlyArray<THREE.BufferGeometry>): THREE.BufferGeometry {
  const merged = list.length ? mergeGeometries([...list], false) : null;
  for (const g of list) g.dispose();
  return merged ?? new THREE.BufferGeometry();
}

/** Merges a whole model into one geometry to draw with `bakedMaterial`. */
export const mergeModel = (root: THREE.Object3D): THREE.BufferGeometry => merge(collect(root).map((p) => p.geometry));

/**
 * Merges every plain, solid, untextured mesh under `root` into one mesh per finish:
 * matte, shiny and glowing. A table goes from ~60 draw calls to 1 or 2. Textured, see-through and `keepLive` parts are left as they are.
 */
export function bake(root: THREE.Object3D): void {
  const pieces = collect(root);
  if (pieces.length < 2) { for (const p of pieces) p.geometry.dispose(); return; }
  for (const p of pieces) p.mesh.removeFromParent();
  for (const finish of ["matte", "shiny", "glow"] as const) {
    const group = pieces.filter((p) => p.finish === finish);
    if (!group.length) continue;
    const mesh = new THREE.Mesh(merge(group.map((p) => p.geometry)), bakedMaterial(finish));
    mesh.castShadow = mesh.receiveShadow = finish !== "glow";
    mesh.userData.baked = true;
    root.add(mesh);
  }
}
