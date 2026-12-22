import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PALETTE, bakedMaterial, box, capsule, cyl, detail, dome, keepLive, lathe, mat, mergeModel, part, slab, sphere, torus, whenQualityChanges, wrapped, bake } from "./kit";

export type Role = "diner" | "owner" | "cook" | "chef" | "server" | "cleaner" | "inspector" | "guard" | HostRole;
/** Whoever greets guests, by kind of place: Ate at the stall, Manang at the carinderia, a receptionist, a maître d'. */
export type HostRole = "ate" | "manang" | "receptionist" | "maitre";

const SKIN = ["#f1c9a5", "#d9a27b", "#b97d56", "#8d5a3b", "#e8b892"] as const;
const SHIRTS = ["#5aa9d6", "#e2704f", "#f2c14e", "#7bb662", "#b48ad6", "#ef8fa6", "#4f7fb8", "#e6e1d3"] as const;
const PANTS = ["#3b4a63", "#5b4b3a", "#2e2e33", "#6d7f9a", "#8a7a5c"] as const;
const SHOES = ["#f2f0ea", "#2b2622", "#a8641c", "#c4583a"] as const;
const HAIR = ["#2b2622", "#4a3426", "#1d1a18", "#6b4a2f"] as const;
const HAIR_STYLES = ["short", "parted", "bob", "ponytail", "curly", "buzz", "bun", "long"] as const;
type HairStyle = (typeof HAIR_STYLES)[number];
const OUTFITS = ["tee", "striped", "polo", "dress", "hoodie"] as const;
type Outfit = (typeof OUTFITS)[number];

const UNIFORM: Readonly<Record<Exclude<Role, "diner">, string>> = { owner: "#e2704f", cook: "#fbfbf7", chef: "#fbfbf7", server: "#2f5d78", cleaner: "#7bb662", inspector: "#c8a46a",
  guard: "#e8eef5", ate: "#ef8fa6", manang: "#f2c14e", receptionist: "#38a89a", maitre: "#26262b" };
const ROLE_HAIR: Partial<Record<Role, HairStyle>> = { ate: "ponytail", manang: "buzz", receptionist: "bob", maitre: "parted", inspector: "buzz", guard: "buzz", chef: "buzz", cook: "buzz" };

/** Different-looking guests. Beyond this many they share a look, so a new arrival never has to be modelled mid-day. */
export const GUEST_LOOKS = 24;

const pickFrom = <T>(list: ReadonlyArray<T>, seed: number): T => list[Math.abs(Math.floor(seed)) % list.length] as T;

// ---------- the rig ----------

export const JOINTS = ["body", "head", "armL", "armR", "legL", "legR"] as const;
export type Joint = (typeof JOINTS)[number];
export type Rig = Readonly<Record<Joint, THREE.Object3D>>;
/** Where each joint sits when standing. Everything but the body hangs off the body. */
export const REST: Readonly<Record<Joint, readonly [number, number, number]>> = {
  body: [0, 0, 0], head: [0, 0.93, 0], armL: [-0.175, 0.725, 0], armR: [0.175, 0.725, 0], legL: [-0.075, 0.4, 0], legR: [0.075, 0.4, 0],
};
type Parts = Readonly<Record<Joint, THREE.Group>>;

/** Torsos are a little flatter front to back than they are wide. */
const FLAT = 0.84;

// ---------- modelling ----------

function modelFace(head: THREE.Group, skin: THREE.Material, blush: string): void {
  const ink = mat(PALETTE.ink);
  part(head, sphere(0.17, 11), skin);
  for (const side of [-1, 1] as const) {
    part(head, sphere(0.021, 6), ink, side * 0.06, 0.004, 0.155).scale.set(1, 1.3, 0.6);
    detail(() => {
      part(head, sphere(0.034, 6), skin, side * 0.168, -0.01, 0).scale.set(0.55, 1, 0.8);
      part(head, sphere(0.0075, 4), mat("#ffffff"), side * 0.06 + 0.007, 0.014, 0.168);
      part(head, slab(0.042, 0.009, 0.008), ink, side * 0.062, 0.057, 0.152).rotation.z = side * -0.03;
      part(head, sphere(0.024, 6), mat(blush), side * 0.098, -0.042, 0.128).scale.set(1, 0.65, 0.35);
    });
  }
  detail(() => {
    part(head, sphere(0.019, 6), skin, 0, -0.022, 0.17);
    const smile = part(head, torus(0.034, 0.0055, Math.PI * 0.8), mat("#8f3b3b"), 0, -0.043, 0.152);
    smile.rotation.set(0.2, 0, Math.PI * 1.1);
  });
}

function modelHair(head: THREE.Group, style: HairStyle, color: string): void {
  const hair = mat(color, { rough: 0.62 });
  const cap = (r: number, tilt: number, reach = 0.5) => { part(head, dome(r, reach, 11), hair, 0, 0.012, -0.008).rotation.x = tilt; };
  const lock = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => { part(head, sphere(r, 7), hair, x, y, z).scale.set(sx, sy, sz); };
  switch (style) {
    case "buzz": cap(0.176, -0.42, 0.46); break;
    case "short":
      cap(0.184, -0.42, 0.52);
      lock(0.075, -0.05, 0.13, 0.095, 1.3, 0.6, 0.9);
      lock(0.07, 0.055, 0.135, 0.09, 1.2, 0.6, 0.9);
      break;
    case "parted":
      cap(0.184, -0.4, 0.52);
      lock(0.085, 0.05, 0.128, 0.088, 1.45, 0.55, 0.9);
      lock(0.05, -0.1, 0.105, 0.085, 0.9, 0.8, 0.9);
      break;
    case "bob":
      cap(0.188, -0.32, 0.56);
      for (const side of [-1, 1]) lock(0.085, side * 0.13, -0.05, -0.02, 0.65, 1.5, 1.15);
      lock(0.14, 0, -0.05, -0.095, 1.1, 1, 0.65);
      lock(0.08, 0, 0.128, 0.1, 1.7, 0.45, 0.7);
      break;
    case "ponytail":
      cap(0.183, -0.38, 0.54);
      lock(0.05, 0, 0.09, -0.19);
      part(head, capsule(0.048, 0.24, 7), hair, 0, -0.03, -0.225).rotation.x = 0.22;
      detail(() => { part(head, torus(0.034, 0.013), mat("#e2704f"), 0, 0.075, -0.2).rotation.x = 1.1; });
      lock(0.07, 0.04, 0.133, 0.092, 1.5, 0.5, 0.8);
      break;
    case "curly":
      cap(0.18, -0.4, 0.52);
      for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; lock(0.07, Math.sin(a) * 0.115, 0.115 - Math.max(0, -Math.cos(a)) * 0.07, Math.cos(a) * 0.1 - 0.02); }
      lock(0.09, 0, 0.17, -0.02);
      lock(0.075, -0.11, 0.0, -0.1);
      lock(0.075, 0.11, 0.0, -0.1);
      break;
    case "bun":
      cap(0.183, -0.36, 0.54);
      lock(0.075, 0, 0.18, -0.08);
      lock(0.06, 0, 0.138, 0.09, 2, 0.45, 0.7);
      break;
    case "long":
      cap(0.187, -0.34, 0.55);
      part(head, capsule(0.12, 0.4, 9), hair, 0, -0.08, -0.095).scale.set(1.22, 1, 0.55);
      lock(0.075, -0.06, 0.13, 0.09, 1.2, 0.55, 0.8);
      lock(0.065, 0.075, 0.12, 0.085, 1, 0.6, 0.8);
      break;
  }
}

interface Clothes { readonly top: string; readonly pants: string; readonly shoes: string; readonly longSleeves: boolean }

function modelBody(p: Parts, skin: THREE.Material, c: Clothes): void {
  const top = mat(c.top), pants = mat(c.pants);
  part(p.body, lathe([[0, 0.35], [0.12, 0.355], [0.15, 0.4], [0.152, 0.47], [0.15, 0.56], [0.152, 0.65], [0.135, 0.725], [0.085, 0.775], [0, 0.785]], 11), top).scale.z = FLAT;
  part(p.body, lathe([[0, 0.325], [0.1, 0.33], [0.138, 0.36], [0.148, 0.43]], 11), pants).scale.z = FLAT;
  part(p.body, cyl(0.05, 0.058, 0.09, 8), skin, 0, 0.79, 0);
  for (const arm of [p.armL, p.armR]) {
    part(arm, capsule(0.043, 0.31, 7), c.longSleeves ? top : skin, 0, -0.125, 0);
    if (!c.longSleeves) part(arm, capsule(0.056, 0.17, 7), top, 0, -0.045, 0);
    part(arm, sphere(0.047, 7), skin, 0, -0.285, 0.004);
    detail(() => { part(arm, sphere(0.018, 5), skin, 0, -0.275, 0.046); });
  }
  for (const leg of [p.legL, p.legR]) {
    part(leg, capsule(0.067, 0.4, 7), pants, 0, -0.17, 0);
    part(leg, box(0.105, 0.075, 0.175, 0.034), mat(c.shoes), 0, -0.36, 0.028);
    detail(() => { part(leg, slab(0.11, 0.018, 0.182), mat(c.shoes === "#f2f0ea" ? "#c9c4b8" : "#f2f0ea"), 0, -0.392, 0.028); });
  }
}

/** A curved apron: bib, skirt, waist tie and a pocket. */
function modelApron(body: THREE.Group, color: string, tie: string, bib = true): void {
  const cloth = mat(color);
  part(body, wrapped(0.162, 0.185, 0.24, 2.3), cloth, 0, 0.39, 0).scale.z = FLAT;
  if (bib) part(body, wrapped(0.158, 0.158, 0.2, 1.35), cloth, 0, 0.6, 0).scale.z = FLAT;
  part(body, cyl(0.161, 0.161, 0.026, 11), mat(tie), 0, 0.505, 0).scale.z = FLAT;
  detail(() => {
    part(body, wrapped(0.18, 0.184, 0.075, 0.8), mat(tie), 0, 0.4, 0.002).scale.z = FLAT;
    for (const side of [-1, 1]) part(body, sphere(0.032, 5), mat(tie), side * 0.035, 0.505, -0.142).scale.set(1.2, 0.8, 0.5);
  });
}

function modelCollar(body: THREE.Group, color: string): void {
  for (const side of [-1, 1]) part(body, box(0.075, 0.02, 0.05, 0.01), mat(color), side * 0.042, 0.772, 0.062).rotation.set(0.55, side * 0.35, side * -0.35);
}

function modelButtons(body: THREE.Group, color: string, n: number, x = 0): void {
  for (let i = 0; i < n; i++) part(body, sphere(0.0125, 5), mat(color), x, 0.7 - i * 0.075, i ? 0.13 : 0.12);
}

const wearsCap = (look: number) => look % 8 === 5;

function modelGuest(p: Parts, seed: number, outfit: Outfit, top: string): void {
  switch (outfit) {
    case "tee": detail(() => { part(p.body, wrapped(0.155, 0.155, 0.1, 0.75), mat("#fbf3e2"), 0, 0.59, 0.002).scale.z = FLAT; }); break;
    case "striped": for (const y of [0.45, 0.54, 0.63]) part(p.body, cyl(0.1545, 0.1545, 0.032, 11), mat("#fbf3e2"), 0, y, 0).scale.z = FLAT; break;
    case "polo": detail(() => { modelCollar(p.body, "#fbf3e2"); modelButtons(p.body, "#fbf3e2", 2); }); break;
    case "dress":
      part(p.body, lathe([[0.24, 0.2], [0.235, 0.23], [0.185, 0.36], [0.155, 0.5]], 12), mat(top)).scale.z = FLAT;
      part(p.body, cyl(0.156, 0.158, 0.03, 11), mat("#fbf3e2"), 0, 0.5, 0).scale.z = FLAT;
      break;
    case "hoodie":
      part(p.body, torus(0.085, 0.034), mat(top), 0, 0.775, -0.02).rotation.x = Math.PI / 2 - 0.3;
      detail(() => { part(p.body, wrapped(0.158, 0.16, 0.09, 1.1), mat("#fbf3e2"), 0, 0.45, 0).scale.z = FLAT; for (const x of [-0.03, 0.03]) part(p.body, cyl(0.006, 0.006, 0.09, 4), mat("#fbf3e2"), x, 0.69, 0.125); });
      break;
  }
  detail(() => {
    if (seed % 5 === 1) for (const side of [-1, 1]) part(p.head, torus(0.036, 0.006), mat(PALETTE.ink), side * 0.06, 0.004, 0.172);
    if (seed % 6 === 4) {
      // A sling bag, strap across the chest.
      part(p.body, box(0.075, 0.15, 0.17, 0.03), mat(pickFrom(["#a8641c", "#8f3b4b", "#2f6f99"], seed)), 0.185, 0.41, -0.02);
      const strap = part(p.body, torus(0.168, 0.011), mat("#6b4a2f"), 0, 0.59, 0);
      strap.scale.set(1.02, 1.25, 0.9);
      strap.rotation.set(0, Math.PI / 2, 0.72, "ZYX");
    }
  });
  if (wearsCap(seed)) {
    const cap = mat(pickFrom(["#d94a3a", "#2f6f99", "#5c9b3c"], seed));
    part(p.head, dome(0.192, 0.42, 11), cap, 0, 0.028, -0.004).rotation.x = -0.12;
    part(p.head, cyl(0.105, 0.105, 0.016, 12), cap, 0, 0.075, 0.16).scale.set(1, 1, 0.9);
  }
}

function modelToque(head: THREE.Group, tall: boolean): void {
  const cloth = mat(PALETTE.white), h = tall ? 0.2 : 0.1;
  part(head, cyl(0.145, 0.15, h, 12), cloth, 0, 0.12 + h / 2, -0.02);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; part(head, sphere(0.085, 7), cloth, Math.sin(a) * 0.085, 0.14 + h, Math.cos(a) * 0.085 - 0.02); }
  part(head, sphere(0.1, 8), cloth, 0, 0.18 + h, -0.02);
}

function modelRole(p: Parts, role: Exclude<Role, "diner">): void {
  const { body, head, armL } = p;
  const white = mat(PALETTE.white), ink = mat(PALETTE.ink);
  switch (role) {
    case "owner": {
      // You: coral shirt, white apron and a yellow bandana with a knot at the back.
      modelApron(body, PALETTE.white, "#f2c14e");
      const scarf = mat("#f2c14e");
      part(head, dome(0.194, 0.4, 12), scarf, 0, 0.02, -0.004).rotation.x = -0.2;
      part(head, sphere(0.034, 6), scarf, 0, 0.0, -0.2);
      for (const side of [-1, 1]) part(head, capsule(0.024, 0.11, 6), scarf, side * 0.035, -0.045, -0.215).rotation.z = side * 0.5;
      detail(() => { for (let i = 0; i < 5; i++) { const a = -1 + i * 0.5; part(head, sphere(0.014, 5), white, Math.sin(a) * 0.17, 0.115, Math.cos(a) * 0.155); } });
      return;
    }
    case "cook":
      modelToque(head, false);
      modelApron(body, "#e9e4d8", "#d9533f");
      return;
    case "chef":
      // The head chef: tall toque, double-breasted jacket, red neckerchief, dark apron.
      modelToque(head, true);
      modelApron(body, "#33353b", "#d9533f", false);
      part(body, torus(0.07, 0.024), mat("#d9533f"), 0, 0.785, 0.005).rotation.x = Math.PI / 2 + 0.2;
      detail(() => { modelButtons(body, "#33353b", 3, -0.04); modelButtons(body, "#33353b", 3, 0.04); });
      return;
    case "server":
      modelApron(body, PALETTE.white, PALETTE.ink, false);
      detail(() => { modelCollar(body, PALETTE.white); part(body, box(0.05, 0.035, 0.02, 0.008), mat("#d9533f"), 0, 0.745, 0.115); part(body, slab(0.05, 0.022, 0.008), mat("#f2c14e"), 0.065, 0.66, 0.12); });
      return;
    case "cleaner":
      modelApron(body, "#fbf3e2", "#4f8a34");
      part(head, dome(0.194, 0.4, 12), mat("#5c9b3c"), 0, 0.02, -0.004).rotation.x = -0.2;
      for (const arm of [p.armL, p.armR]) part(arm, capsule(0.052, 0.15, 7), mat("#f2c14e"), 0, -0.25, 0);
      return;
    case "inspector": {
      // The secret inspector: trench coat, fedora, dark glasses and a notebook.
      const coat = mat("#c8a46a"), felt = mat("#3b3330");
      part(body, lathe([[0.235, 0.17], [0.23, 0.2], [0.18, 0.42], [0.168, 0.52], [0.172, 0.64], [0.15, 0.735], [0.09, 0.785]], 12), coat).scale.z = FLAT;
      part(body, cyl(0.174, 0.174, 0.034, 12), mat("#8a6a3a"), 0, 0.5, 0).scale.z = FLAT;
      part(head, cyl(0.27, 0.27, 0.016, 16), felt, 0, 0.085, 0);
      part(head, lathe([[0.178, 0.085], [0.17, 0.17], [0.14, 0.235], [0.06, 0.215], [0, 0.205]], 12), felt);
      part(head, cyl(0.181, 0.183, 0.035, 12), mat("#8f3b4b"), 0, 0.115, 0);
      for (const side of [-1, 1]) part(head, box(0.085, 0.058, 0.02, 0.012), ink, side * 0.055, 0.005, 0.168);
      part(head, slab(0.04, 0.012, 0.012), ink, 0, 0.012, 0.176);
      part(armL, box(0.13, 0.17, 0.026, 0.01), mat("#8f3b4b"), 0.02, -0.3, 0.06);
      part(armL, slab(0.115, 0.155, 0.006), white, 0.02, -0.3, 0.076);
      detail(() => { modelCollar(body, "#b08d55"); modelButtons(body, "#6b4a2f", 3, 0.03); });
      return;
    }
    case "guard": {
      // Pinoy security guard: light-blue shirt, navy cap, badge, belt and a logbook.
      const navy = mat("#1f2f4f"), gold = mat("#d2a64a", { rough: 0.4 });
      part(head, lathe([[0.176, 0.055], [0.178, 0.1], [0.215, 0.16], [0.19, 0.195], [0, 0.205]], 13), navy);
      part(head, cyl(0.115, 0.115, 0.014, 12), ink, 0, 0.066, 0.13);
      part(head, sphere(0.026, 6), gold, 0, 0.13, 0.196).scale.z = 0.5;
      part(body, cyl(0.157, 0.157, 0.042, 11), ink, 0, 0.42, 0).scale.z = FLAT;
      part(body, box(0.05, 0.036, 0.016, 0.008), gold, 0, 0.42, 0.135);
      part(body, sphere(0.025, 6), gold, -0.07, 0.66, 0.115).scale.z = 0.5;
      part(armL, box(0.14, 0.19, 0.035, 0.012), mat("#2f6f99"), 0.02, -0.3, 0.05);
      detail(() => { modelCollar(body, "#cfdbe8"); part(body, slab(0.026, 0.2, 0.008), navy, 0, 0.64, 0.13); for (const x of [-0.13, 0.13]) part(body, box(0.075, 0.018, 0.09, 0.008), navy, x, 0.752, 0); });
      return;
    }
    case "ate":
      // Ate at the stall: floral blouse, apron with a coin pouch, a flower in her hair.
      modelApron(body, "#fbf3e2", "#5c9b3c");
      part(body, box(0.11, 0.085, 0.05, 0.022), mat("#c4652a"), 0.07, 0.44, 0.15);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; part(head, sphere(0.022, 5), mat("#fff6f0"), 0.145 + Math.sin(a) * 0.026, 0.09 + Math.cos(a) * 0.026, 0.08); }
      part(head, sphere(0.016, 5), mat("#f2c14e"), 0.15, 0.09, 0.098);
      detail(() => { for (const [x, y, z] of [[-0.12, 0.68, 0.08], [0.115, 0.7, 0.075], [-0.145, 0.57, 0.03], [0.145, 0.6, 0.03], [0, 0.67, -0.13], [-0.07, 0.6, -0.115], [0.08, 0.56, -0.11]] as const) part(body, sphere(0.018, 5), mat("#fff6c2"), x, y, z); });
      return;
    case "manang":
      // Manang at the carinderia counter: duster dress, hairnet, towel on the shoulder.
      part(body, lathe([[0.26, 0.14], [0.255, 0.17], [0.2, 0.36], [0.17, 0.54], [0.166, 0.66]], 12), mat("#f2c14e")).scale.z = FLAT;
      part(head, dome(0.19, 0.44, 11), mat("#b9b0a0"), 0, 0.014, -0.012).rotation.x = -0.42;
      part(head, sphere(0.07, 7), mat("#b9b0a0"), 0, 0.14, -0.15);
      part(body, box(0.1, 0.035, 0.3, 0.015), white, 0.11, 0.765, 0).rotation.z = -0.35;
      detail(() => {
        for (const [x, z] of [[0.11, 0.152], [0.11, -0.152]] as const) part(body, box(0.1, 0.15, 0.02, 0.008), white, x, 0.69, z);
        for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, r = 0.225 - (i % 2) * 0.03; part(body, sphere(0.021, 5), mat(i % 2 ? "#e2704f" : "#fbf3e2"), Math.sin(a) * r, 0.24 + (i % 2) * 0.13, Math.cos(a) * r * FLAT); }
      });
      return;
    case "receptionist":
      // Polo shirt with a name tag, a scarf and a headset.
      modelCollar(body, PALETTE.white);
      part(body, torus(0.064, 0.02), mat("#f2c14e"), 0, 0.79, 0.004).rotation.x = Math.PI / 2 + 0.2;
      part(body, slab(0.075, 0.034, 0.01), white, 0.07, 0.665, 0.12);
      detail(() => { part(head, torus(0.196, 0.011, Math.PI), ink, 0, 0.0, 0); part(head, sphere(0.036, 6), ink, 0.186, -0.01, 0); part(head, cyl(0.006, 0.006, 0.13, 4), ink, 0.13, -0.075, 0.12).rotation.set(1.2, 0, 0.5); });
      return;
    case "maitre":
      // Maître d': black suit, white shirt, bow tie, a cloth over the arm.
      part(body, wrapped(0.156, 0.154, 0.24, 0.62), white, 0, 0.62, 0).scale.z = FLAT;
      for (const side of [-1, 1]) {
        part(body, box(0.05, 0.028, 0.026, 0.01), mat("#8f3b4b"), side * 0.03, 0.752, 0.115).rotation.z = side * 0.3;
        detail(() => { part(body, box(0.034, 0.2, 0.014, 0.006), mat("#3a3a42"), side * 0.06, 0.635, 0.128).rotation.z = side * 0.18; });
      }
      part(armL, box(0.13, 0.17, 0.04, 0.012), white, 0, -0.24, 0.035);
      detail(() => { modelButtons(body, PALETTE.ink, 3); part(body, slab(0.036, 0.02, 0.01), mat("#d2a64a"), -0.09, 0.665, 0.11); });
      return;
  }
}

function modelPerson(role: Role, look: number): Parts {
  const p = Object.fromEntries(JOINTS.map((j) => [j, new THREE.Group()])) as unknown as Parts;
  const guest = role === "diner";
  const outfit = pickFrom(OUTFITS, look * 3 + (look >> 2)), dress = guest && outfit === "dress";
  const style = guest ? (dress ? pickFrom(["bob", "ponytail", "long", "bun"] as const, look) : pickFrom(HAIR_STYLES, look * 5 + 1)) : ROLE_HAIR[role] ?? pickFrom(HAIR_STYLES, look);
  const capped = guest ? wearsCap(look) : role === "owner" || role === "cleaner";
  const top = guest ? pickFrom(SHIRTS, look * 13 + 3) : UNIFORM[role];
  const tone = pickFrom(SKIN, look * 7 + 1), skin = mat(tone, { rough: 0.7 });
  const bare = dress || role === "manang";
  modelFace(p.head, skin, `#${new THREE.Color(tone).lerp(new THREE.Color("#e2604f"), 0.32).getHexString()}`);
  // Under a cap or a bandana, big hair would poke through.
  modelHair(p.head, capped ? "buzz" : style, pickFrom(HAIR, look * 3 + (look >> 3)));
  modelBody(p, skin, {
    top, pants: bare ? tone : guest ? pickFrom(PANTS, look * 5) : role === "maitre" ? "#26262b" : "#33353b", shoes: guest ? pickFrom(SHOES, look) : role === "manang" ? "#c4583a" : PALETTE.ink,
    longSleeves: role === "maitre" || role === "chef" || role === "inspector" || (guest && outfit === "hoodie"),
  });
  if (guest) modelGuest(p, look, outfit, top); else modelRole(p, role);
  return p;
}

// ---------- one mesh per person ----------

let shapes = new Map<string, THREE.BufferGeometry>();
whenQualityChanges(() => { for (const g of shapes.values()) g.dispose(); shapes = new Map(); });

/** A person as one skinned geometry: every vertex follows exactly one joint, like a jointed toy. */
function personGeometry(role: Role, look: number): THREE.BufferGeometry {
  const key = `${role}|${look}`;
  const known = shapes.get(key);
  if (known) return known;
  const parts = modelPerson(role, look);
  const pieces = JOINTS.map((joint, i) => {
    const g = mergeModel(parts[joint]).translate(...REST[joint]);
    const n = g.attributes.position?.count ?? 0;
    const index = new Uint8Array(n * 4), weight = new Uint8Array(n * 4);
    for (let v = 0; v < n; v++) { index[v * 4] = i; weight[v * 4] = 255; }
    g.setAttribute("skinIndex", new THREE.BufferAttribute(index, 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(weight, 4, true));
    return g;
  });
  const geometry = mergeGeometries(pieces, false);
  for (const g of pieces) g.dispose();
  shapes.set(key, geometry);
  return geometry;
}

const BOUNDS = new THREE.Sphere(new THREE.Vector3(0, 0.65, 0), 0.95);

/**
 * A little toy person (about 1.1 m tall so they read well from above), drawn in a single call.
 * `userData.rig` holds the joints; see `person-pose.ts` for walking, sitting, eating and so on.
 */
export function createPerson(role: Role, seed: number): THREE.Group {
  const g = new THREE.Group();
  const look = role === "diner" ? Math.abs(Math.floor(seed)) % GUEST_LOOKS : seed;
  const bones = JOINTS.map((joint) => { const b = new THREE.Bone(); b.name = joint; b.position.set(...REST[joint]); return b; });
  const [body, ...limbs] = bones as [THREE.Bone, ...THREE.Bone[]];
  body.add(...limbs);
  const mesh = new THREE.SkinnedMesh(personGeometry(role, look), bakedMaterial());
  mesh.add(body);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.boundingSphere = BOUNDS.clone();
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  Object.assign(g.userData, { rig: Object.fromEntries(JOINTS.map((j, i) => [j, bones[i]])), head: bones[1], body: mesh, role, look });
  if (role === "cleaner") {
    const mop = createMop();
    g.add(mop);
    g.userData.mop = mop;
  }
  return g;
}

/** Remodels someone already on screen at the current quality. They keep their place and pose. */
export function refreshPerson(person: THREE.Object3D): void {
  const { body, role, look } = person.userData as { body?: THREE.SkinnedMesh; role?: Role; look?: number };
  if (!body || !role || look === undefined) return;
  body.geometry = personGeometry(role, look);
  body.material = bakedMaterial();
}

function createMop(): THREE.Group {
  const mop = new THREE.Group();
  part(mop, cyl(0.014, 0.014, 0.9, 6), mat(PALETTE.wood), 0, 0.47, 0);
  part(mop, box(0.2, 0.035, 0.07, 0.012), mat("#2f6f99"), 0, 0.06, 0);
  for (let i = 0; i < 6; i++) part(mop, capsule(0.024, 0.1, 5), mat(i % 2 ? "#e9e4d8" : "#d8d4c8"), -0.08 + i * 0.032, 0.03, (i % 2) * 0.03 - 0.015).rotation.x = (i % 2 ? 1 : -1) * 0.5;
  mop.position.set(0.17, 0, 0.27);
  mop.rotation.x = 0.2;
  bake(mop);
  return keepLive(mop);
}

/** A plate the server carries; shown or hidden as they walk. */
export function createTray(): THREE.Group {
  const t = new THREE.Group();
  part(t, lathe([[0, 0], [0.17, 0], [0.185, 0.022], [0.175, 0.022], [0.165, 0.01], [0, 0.01]], 13), mat(PALETTE.steel, { rough: 0.35 }));
  part(t, lathe([[0, 0.012], [0.07, 0.014], [0.115, 0.036], [0.108, 0.038], [0.065, 0.024], [0, 0.024]], 12), mat(PALETTE.white));
  part(t, sphere(0.062, 8), mat(PALETTE.rice), -0.025, 0.03, 0).scale.set(1, 0.7, 1);
  part(t, sphere(0.045, 7), mat(PALETTE.adobo), 0.045, 0.035, 0.015).scale.set(1.1, 0.65, 1);
  detail(() => { part(t, sphere(0.014, 5), mat(PALETTE.greens), 0.03, 0.065, 0.03); });
  bake(t);
  return t;
}
