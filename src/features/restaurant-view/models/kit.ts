import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Shared low-poly materials and geometries. Every model in a diorama reuses these, so a busy floor stays cheap. */
const materials = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: string, opts: { emissive?: string; rough?: number; opacity?: number } = {}): THREE.MeshStandardMaterial {
  const key = `${color}|${opts.emissive ?? ""}|${opts.rough ?? ""}|${opts.opacity ?? ""}`;
  let m = materials.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: opts.rough ?? 0.8, emissive: opts.emissive ?? "#000000", emissiveIntensity: opts.emissive ? 0.9 : 0, transparent: opts.opacity !== undefined, opacity: opts.opacity ?? 1 });
    materials.set(key, m);
  }
  return m;
}

const geometries = new Map<string, THREE.BufferGeometry>();
function cached<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = geometries.get(key);
  if (!g) { g = make(); geometries.set(key, g); }
  return g as T;
}
export const box = (w: number, h: number, d: number) => cached(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
export const cyl = (rt: number, rb: number, h: number, seg = 10) => cached(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
export const sphere = (r: number, seg = 8) => cached(`s${r},${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)));
export const torus = (r: number, t: number) => cached(`t${r},${t}`, () => new THREE.TorusGeometry(r, t, 6, 12));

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

const BAKED = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.8 });

/** Leaves this object (and everything under it) out of `bake`: things that move, blink or change. */
export function keepLive<T extends THREE.Object3D>(o: T): T {
  o.userData.dynamic = true;
  return o;
}

/**
 * Merges every plain, solid, untextured mesh under `root` into one mesh that carries its colours per vertex.
 * A table goes from ~20 draw calls to 1, a person from ~12 to 2. Textured, see-through, glowing and
 * `keepLive` parts are left as they are.
 */
export function bake(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const pieces: THREE.BufferGeometry[] = [];
  const merged: THREE.Mesh[] = [];
  const m = new THREE.Matrix4();
  const walk = (o: THREE.Object3D): void => {
    if (o !== root && o.userData.dynamic) return;
    if (o instanceof THREE.Mesh && o !== root) {
      const material = o.material;
      if (material instanceof THREE.MeshStandardMaterial && !material.map && !material.transparent && material.emissiveIntensity === 0 && o.geometry.attributes.normal) {
        const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone());
        for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
        g.applyMatrix4(m.multiplyMatrices(toRoot, o.matrixWorld));
        const n = g.attributes.position?.count ?? 0, c = material.color, colors = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b; }
        g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
        pieces.push(g);
        merged.push(o);
      }
    }
    for (const child of [...o.children]) walk(child);
  };
  walk(root);
  if (pieces.length < 2) { for (const g of pieces) g.dispose(); return; }
  const geometry = mergeGeometries(pieces, false);
  for (const g of pieces) g.dispose();
  if (!geometry) return;
  for (const o of merged) o.removeFromParent();
  const mesh = new THREE.Mesh(geometry, BAKED);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.baked = true;
  root.add(mesh);
}
