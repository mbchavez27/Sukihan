import * as THREE from "three";
import type { DishId } from "@/features/game-data";
import { foodCanvas } from "@/features/food-art";
import type { PropKind } from "../domain/layout";
import { createPot, createRegister } from "./kitchen";
import { PALETTE, bake, box, capsule, cyl, detail, dome, keepLive, lathe, mat, part, pyramid, slab, sphere, torus } from "./kit";

export interface MenuItem { readonly id: DishId; readonly name: string; readonly price: number }
/** What a prop may need to paint itself: today's menu, and the name and founding year for the heritage plaque. */
export interface PropContext { readonly menu: ReadonlyArray<MenuItem>; readonly brand: string; readonly founded: number }

/**
 * Props that make it feel like a real Pinoy carinderia: the ulam chalkboard, the big kaldero of rice, a stand fan,
 * condiment trays (patis, toyo, suka, calamansi), banig placemats, a parked tricycle and the classic sign.
 * Signs are painted on small canvases, laid out in little units and drawn at eight times that so the letters stay crisp.
 */

const SIGN_SCALE = 8;
const signFont = (px: number, weight = 800) => `${weight} ${px}px Nunito, system-ui, sans-serif`;

function signTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w * SIGN_SCALE; c.height = h * SIGN_SCALE;
  const t = new THREE.CanvasTexture(c);
  const paint = () => {
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(SIGN_SCALE, 0, 0, SIGN_SCALE, 0, 0);
    ctx.textAlign = "start";
    draw(ctx);
    t.needsUpdate = true;
  };
  paint();
  // Again once the lettering has loaded.
  if (document.fonts && document.fonts.status !== "loaded") void document.fonts.ready.then(paint);
  t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const flat = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, toneMapped: false });

/** Chalkboard of today's ulam with prices, hand-lettered. */
function ulamTexture(items: ReadonlyArray<{ name: string; price: number }>): THREE.CanvasTexture {
  return signTexture(96, 72, (x) => {
    x.fillStyle = "#2f4a3a"; x.fillRect(0, 0, 96, 72);
    x.fillStyle = "#8a5a35"; x.fillRect(0, 0, 96, 3); x.fillRect(0, 69, 96, 3); x.fillRect(0, 0, 3, 72); x.fillRect(93, 0, 3, 72);
    x.fillStyle = "#f6e7c4"; x.font = signFont(9); x.textBaseline = "top";
    x.fillText("ULAM NGAYON", 16, 6, 64);
    x.fillStyle = "#f2c14e"; x.fillRect(14, 16, 68, 1);
    x.font = signFont(7);
    items.slice(0, 6).forEach((it, i) => {
      x.fillStyle = "#fbf3e2"; x.fillText(it.name, 7, 21 + i * 8, 58);
      x.fillStyle = "#f2c14e"; x.fillText(`P${it.price}`, 70, 21 + i * 8);
    });
  });
}

/** A hand-lettered cardboard price card, torn a bit at the corners. */
function priceCardTexture(item: MenuItem | undefined): THREE.CanvasTexture {
  return signTexture(32, 20, (x) => {
    x.fillStyle = "#d8b98a"; x.fillRect(1, 1, 30, 18);
    x.fillStyle = "#c9a774"; x.fillRect(0, 2, 1, 15); x.fillRect(31, 3, 1, 16); x.fillRect(3, 19, 26, 1);
    x.fillStyle = "#2b2622"; x.font = signFont(6); x.textBaseline = "top"; x.textAlign = "center";
    x.fillText((item?.name ?? "ULAM").split(" ")[0]?.toUpperCase().slice(0, 7) ?? "ULAM", 16, 3);
    x.fillStyle = "#c4583a"; x.font = signFont(8);
    x.fillText(`P${item?.price ?? 50}`, 16, 10);
  });
}

/** A bright counter menu board: a banner, then a big picture and price per combo. */
function menuBoardTexture(menu: ReadonlyArray<MenuItem>): THREE.CanvasTexture {
  const items = menu.slice(0, 3);
  return signTexture(144, 72, (x) => {
    x.fillStyle = "#e2704f"; x.fillRect(0, 0, 144, 72);
    x.fillStyle = "#f2c14e"; x.fillRect(0, 0, 144, 13);
    x.fillStyle = "#2b2622"; x.font = signFont(9); x.textBaseline = "top"; x.textAlign = "center";
    x.fillText("VALUE MEALS", 72, 2);
    items.forEach((it, i) => {
      const cx = 24 + i * 48;
      x.fillStyle = "#fff8e6"; x.fillRect(cx - 21, 16, 42, 52);
      x.imageSmoothingEnabled = false; x.drawImage(foodCanvas(it.id), cx - 16, 18, 32, 32);
      x.fillStyle = "#2b2622"; x.font = signFont(6); x.fillText(it.name.toUpperCase(), cx, 51, 38);
      x.fillStyle = "#c4583a"; x.font = signFont(8); x.fillText(`P${it.price}`, cx, 59);
    });
  });
}

/** A cream plaque with a maroon frame: the restaurant's name and the year it opened. */
function plaqueTexture(brand: string, founded: number): THREE.CanvasTexture {
  return signTexture(96, 40, (x) => {
    x.fillStyle = "#8f3b4b"; x.fillRect(0, 0, 96, 40);
    x.fillStyle = "#fbf3e2"; x.fillRect(3, 3, 90, 34);
    x.fillStyle = "#8f3b4b"; x.fillRect(5, 5, 86, 1); x.fillRect(5, 34, 86, 1);
    x.font = signFont(8); x.textBaseline = "top"; x.textAlign = "center";
    x.fillText(brand.toUpperCase(), 48, 10, 80);
    x.fillStyle = "#6b6157"; x.font = signFont(7);
    x.fillText(`EST. ${founded}`, 48, 22);
  });
}

/** An old sepia photo of the first stall, in a frame. */
const oldPhotoTexture = () => signTexture(24, 18, (x) => {
  x.fillStyle = "#c8a46a"; x.fillRect(0, 0, 24, 18);
  x.fillStyle = "#e9d6ae"; x.fillRect(2, 2, 20, 14);
  x.fillStyle = "#a07a4c"; x.fillRect(2, 11, 20, 5); x.fillRect(6, 5, 12, 2); x.fillRect(7, 7, 1, 4); x.fillRect(16, 7, 1, 4);
  x.fillStyle = "#6b4a2c"; x.fillRect(9, 8, 2, 4); x.fillRect(13, 8, 2, 4);
});

const bawalTexture = () => signTexture(64, 24, (x) => {
  x.fillStyle = "#fbf3e2"; x.fillRect(0, 0, 64, 24);
  x.fillStyle = "#d94a3a"; x.fillRect(0, 0, 64, 2); x.fillRect(0, 22, 64, 2);
  x.font = signFont(8); x.textBaseline = "top"; x.fillText("BAWAL ANG", 9, 4, 48);
  x.fillText("MANGUTANG!", 7, 13, 50);
});

export function createProp(kind: PropKind, ctx: PropContext = { menu: [], brand: "", founded: 2027 }): THREE.Group {
  const g = new THREE.Group();
  const menu = ctx.menu;
  switch (kind) {
    case "price-cards": {
      // Cardboard prices on sticks, poked into a crate of vegetables by the street.
      crate(g, 0.9, 0.32, 0.32);
      const veg = ["#5c9b3c", "#d94a3a", "#e48b2f", "#74b552", "#6a3f86"];
      for (let i = 0; i < 9; i++) part(g, sphere(0.062, 7), mat(veg[i % 5] ?? "#5c9b3c"), -0.36 + i * 0.09, 0.32, (i % 2) * 0.12 - 0.06).scale.set(1, 0.85, 1.1);
      menu.slice(0, 3).forEach((it, i) => {
        const x = -0.3 + i * 0.3;
        part(g, cyl(0.01, 0.01, 0.5, 5), mat(PALETTE.darkWood), x, 0.55, 0);
        const card = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.2), flat(priceCardTexture(it)));
        card.position.set(x, 0.85, 0.02);
        card.rotation.z = (i - 1) * 0.08;
        part(g, slab(0.32, 0.2, 0.01), mat("#b9945f"), x, 0.85, 0.01).rotation.z = card.rotation.z;
        g.add(card);
      });
      break;
    }
    case "turo-turo": {
      // Point-and-pick counter: a row of ulam pots under a glass case.
      part(g, box(1.0, 0.74, 0.5), mat(PALETTE.darkWood), 0, 0.38, 0);
      for (const x of [-0.33, 0, 0.33]) part(g, box(0.29, 0.54, 0.03, 0.012), mat(PALETTE.wood), x, 0.39, 0.25);
      part(g, box(1.06, 0.045, 0.56, 0.018), mat(PALETTE.wood), 0, 0.77, 0);
      ["#7a3b1e", "#c4652a", "#5c9b3c", "#e8b13a"].forEach((c, i) => {
        const x = -0.36 + i * 0.24, pot = createPot(0.098, 0.13, "#9aa0a5", c);
        pot.position.set(x, 0.79, 0);
        g.add(pot);
        for (let k = 0; k < 4; k++) part(g, sphere(0.03, 6), mat(c), x + Math.cos(k * 1.6) * 0.045, 0.915, Math.sin(k * 1.6) * 0.045).scale.y = 0.6;
      });
      for (const x of [-0.5, 0.5]) for (const z of [-0.25, 0.25]) part(g, cyl(0.011, 0.011, 0.34, 5), mat(PALETTE.steel, { rough: 0.3 }), x, 0.96, z);
      part(g, slab(1.0, 0.32, 0.5), mat("#cfe9f0", { opacity: 0.2 }), 0, 0.95, 0).castShadow = false;
      part(g, box(1.04, 0.03, 0.54), mat(PALETTE.steel, { rough: 0.3 }), 0, 1.13, 0);
      g.userData.steam = new THREE.Vector3(0, 1.15, 0);
      break;
    }
    case "menu-board": {
      // Lit from behind, so it glows a little even on a dim evening.
      part(g, box(1.66, 0.88, 0.06), mat(PALETTE.ink), 0, 0, 0);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), flat(menuBoardTexture(menu)));
      face.position.z = 0.035;
      g.add(face);
      g.position.y = 1.5;
      break;
    }
    case "heritage-plaque": {
      part(g, box(0.96, 0.44, 0.04), mat("#4a2a20"), -0.4, 0, 0);
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.38), flat(plaqueTexture(ctx.brand, ctx.founded)));
      plaque.position.set(-0.4, 0, 0.025);
      g.add(plaque);
      part(g, box(0.5, 0.4, 0.04), mat("#c8a46a"), 0.45, 0.02, 0);
      const photo = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.34), flat(oldPhotoTexture()));
      photo.position.set(0.45, 0.02, 0.025);
      g.add(photo);
      g.position.y = 1.4;
      break;
    }
    case "ulam-board": {
      part(g, box(1.3, 0.98, 0.05), mat(PALETTE.darkWood), 0, 0, 0);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), flat(ulamTexture(menu)));
      face.position.z = 0.03;
      g.add(face);
      g.position.y = 1.3;
      break;
    }
    case "a-frame": {
      for (const side of [1, -1]) {
        const leaf = new THREE.Group();
        part(leaf, slab(0.64, 0.6, 0.02), mat("#2f4a3a"), 0, 0.14, 0);
        for (const x of [-0.33, 0.33]) part(leaf, box(0.045, 0.96, 0.04, 0.012), mat(PALETTE.darkWood), x, 0, 0);
        for (const y of [-0.17, 0.45]) part(leaf, box(0.68, 0.05, 0.04, 0.012), mat(PALETTE.darkWood), 0, y, 0);
        if (side > 0) { const face = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.48), flat(ulamTexture(menu))); face.position.set(0, 0.14, 0.013); leaf.add(face); }
        leaf.position.set(0, 0.46, side * 0.13);
        leaf.rotation.x = side * -0.25;
        g.add(leaf);
      }
      break;
    }
    case "kaldero": {
      // The big rice pot on a low table, lid tilted, sandok beside it.
      part(g, box(0.62, 0.05, 0.56, 0.018), mat(PALETTE.wood), 0, 0.405, 0);
      for (const x of [-0.25, 0.25]) for (const z of [-0.22, 0.22]) part(g, box(0.05, 0.38, 0.05, 0.012), mat(PALETTE.darkWood), x, 0.19, z);
      const pot = createPot(0.26, 0.34, "#9aa0a5", PALETTE.rice);
      pot.position.y = 0.43;
      g.add(pot);
      part(g, sphere(0.23, 11), mat(PALETTE.rice), 0, 0.73, 0).scale.y = 0.35;
      const lid = part(g, dome(0.28, 0.5, 12), mat("#8a8f94", { rough: 0.35 }), -0.13, 0.82, -0.05);
      lid.scale.y = 0.28;
      lid.rotation.z = 0.35;
      part(g, sphere(0.035, 6), mat(PALETTE.ink), -0.165, 0.915, -0.05);
      part(g, capsule(0.016, 0.3, 6), mat(PALETTE.wood), 0.16, 0.86, 0.08).rotation.set(0.4, 0, -0.7);
      g.userData.steam = new THREE.Vector3(0, 0.95, 0);
      break;
    }
    case "fan": {
      part(g, lathe([[0, 0], [0.19, 0], [0.19, 0.025], [0.06, 0.06], [0.03, 0.1]], 13), mat(PALETTE.ink));
      part(g, cyl(0.018, 0.022, 1.12, 7), mat(PALETTE.steel, { rough: 0.35 }), 0, 0.62, 0);
      const head = new THREE.Group();
      head.position.y = 1.25;
      part(head, capsule(0.065, 0.2, 9), mat("#2f6f99", { rough: 0.5 }), 0, 0, -0.07).rotation.x = Math.PI / 2;
      // Wire cage: rings and spokes around the blades.
      const wire = mat("#dfe6ea", { rough: 0.35 });
      for (const [r, z] of [[0.25, 0.04], [0.19, 0.085], [0.11, 0.1], [0.19, -0.005]] as const) part(head, torus(r, 0.006), wire, 0, 0, z);
      detail(() => { for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; part(head, slab(0.004, 0.17, 0.004), wire, Math.sin(a) * 0.165, Math.cos(a) * 0.165, 0.076).rotation.set(0, 0, -a); } });
      part(head, cyl(0.045, 0.045, 0.02, 10), mat("#d9533f"), 0, 0, 0.105).rotation.x = Math.PI / 2;
      const blades = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2, b = part(blades, sphere(0.1, 8), mat("#5aa9d6"), Math.sin(a) * 0.115, Math.cos(a) * 0.115, 0);
        b.scale.set(0.62, 1, 0.09);
        b.rotation.set(0, 0.35, -a, "ZYX");
      }
      blades.position.z = 0.045;
      bake(blades);
      head.add(keepLive(blades));
      bake(head);
      g.add(head);
      g.userData.blades = blades;
      g.userData.head = keepLive(head);
      break;
    }
    case "water": {
      part(g, box(0.36, 0.82, 0.36, 0.05), mat(PALETTE.white, { rough: 0.5 }), 0, 0.42, 0);
      part(g, box(0.26, 0.2, 0.02, 0.01), mat("#c9cdd1"), 0, 0.6, 0.175);
      part(g, box(0.28, 0.025, 0.1, 0.01), mat(PALETTE.darkSteel), 0, 0.47, 0.2);
      for (const [x, c] of [[-0.07, "#5aa9d6"], [0.07, PALETTE.coral]] as const) { part(g, box(0.05, 0.05, 0.06, 0.014), mat(c), x, 0.65, 0.205); part(g, cyl(0.011, 0.011, 0.04, 5), mat(c), x, 0.61, 0.215); }
      // An upturned five-gallon bottle with ribs.
      part(g, lathe([[0.05, 0.83], [0.06, 0.87], [0.145, 0.93], [0.15, 0.98], [0.138, 1.0], [0.15, 1.02], [0.15, 1.1], [0.138, 1.12], [0.15, 1.14], [0.148, 1.24], [0.12, 1.28], [0, 1.285]], 13), mat("#8fcbe0", { rough: 0.2 }));
      part(g, cyl(0.08, 0.09, 0.03, 10), mat("#2f6f99"), 0, 0.84, 0);
      break;
    }
    case "tricycle": {
      createTricycle(g);
      break;
    }
    case "bawal": {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.3), flat(bawalTexture()));
      g.add(face);
      part(g, box(0.86, 0.36, 0.03, 0.012), mat(PALETTE.darkWood), 0, 0, -0.02);
      break;
    }
  }
  return g;
}

/** A slatted wooden crate, open at the top. */
function crate(g: THREE.Group, w: number, h: number, d: number): void {
  const wood = mat(PALETTE.wood), dark = mat(PALETTE.darkWood);
  part(g, slab(w - 0.05, 0.03, d - 0.05), dark, 0, h * 0.7, 0);
  for (let i = 0; i < 3; i++) {
    const y = h * (0.17 + i * 0.33);
    for (const z of [-d / 2, d / 2]) part(g, box(w, h * 0.27, 0.036, 0.01), wood, 0, y, z);
    for (const x of [-w / 2, w / 2]) part(g, box(0.036, h * 0.27, d, 0.01), wood, x, y, 0);
  }
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) for (const z of [-d / 2 - 0.012, d / 2 + 0.012]) part(g, slab(0.05, h, 0.025), dark, x, h / 2, z);
}

/** A wheel standing on the road, rolling along x: tyre, rim and hub. */
function wheel(g: THREE.Group, r: number, w: number, x: number, z: number, rim: string = PALETTE.steel): void {
  part(g, cyl(r, r, w * 0.7, 13), mat(PALETTE.ink), x, r, z).rotation.x = Math.PI / 2;
  part(g, torus(r - w * 0.32, w * 0.36), mat(PALETTE.ink), x, r, z);
  part(g, cyl(r * 0.56, r * 0.56, w * 0.96, 11), mat(rim, { rough: 0.35 }), x, r, z).rotation.x = Math.PI / 2;
  part(g, cyl(r * 0.2, r * 0.2, w * 1.15, 8), mat("#d9533f"), x, r, z).rotation.x = Math.PI / 2;
}

/** A motorcycle with a covered sidecar, in classic Pinoy colours. Nose along +x. */
function createTricycle(g: THREE.Group): void {
  const body = mat("#2f6f99", { rough: 0.45 }), trim = mat("#f2c14e", { rough: 0.45 }), chrome = mat(PALETTE.steel, { rough: 0.25 }), dark = mat(PALETTE.darkSteel, { rough: 0.45 });
  // The motorcycle.
  for (const x of [0.45, -0.55]) wheel(g, 0.2, 0.1, x, -0.5);
  part(g, box(0.3, 0.22, 0.17), dark, -0.05, 0.36, -0.5);
  part(g, sphere(0.15, 9), mat("#d9533f", { rough: 0.4 }), 0.08, 0.6, -0.5).scale.set(1.35, 0.75, 0.75);
  part(g, box(0.5, 0.075, 0.18), mat(PALETTE.ink), -0.32, 0.6, -0.5);
  part(g, capsule(0.03, 0.5, 6), chrome, -0.4, 0.25, -0.61).rotation.z = Math.PI / 2;
  for (const z of [-0.055, 0.055]) part(g, cyl(0.02, 0.02, 0.66, 6), chrome, 0.37, 0.5, -0.5 + z).rotation.z = 0.27;
  part(g, cyl(0.016, 0.016, 0.5, 6), chrome, 0.28, 0.84, -0.5).rotation.x = Math.PI / 2;
  for (const z of [-0.73, -0.27]) part(g, capsule(0.026, 0.12, 6), mat(PALETTE.ink), 0.28, 0.84, z).rotation.x = Math.PI / 2;
  part(g, sphere(0.075, 9), chrome, 0.38, 0.74, -0.5);
  part(g, sphere(0.06, 8), mat("#fff6d0", { emissive: "#7a6a3a" }), 0.415, 0.74, -0.5).scale.x = 0.6;
  part(g, box(0.28, 0.03, 0.12, 0.012), body, 0.45, 0.425, -0.5);
  // The sidecar: tub, bench, windscreen and a canopy.
  part(g, box(1.1, 0.42, 0.75, 0.09), body, -0.05, 0.5, 0.15);
  part(g, box(1.13, 0.05, 0.79, 0.02), trim, -0.05, 0.6, 0.15);
  part(g, box(1.13, 0.045, 0.79, 0.02), chrome, -0.05, 0.33, 0.15);
  part(g, box(0.36, 0.1, 0.6), mat("#d9533f"), -0.36, 0.73, 0.15);
  part(g, box(0.09, 0.42, 0.6), mat("#d9533f"), -0.53, 0.92, 0.15);
  for (const x of [-0.56, 0.46]) for (const z of [-0.18, 0.48]) part(g, cyl(0.018, 0.018, 0.76, 6), chrome, x, 1.06, z);
  part(g, slab(0.012, 0.42, 0.64), mat("#9fd6e6", { opacity: 0.45 }), 0.47, 1.1, 0.15).castShadow = false;
  part(g, box(1.24, 0.075, 0.88, 0.035), mat(PALETTE.coral, { rough: 0.5 }), -0.05, 1.46, 0.15);
  part(g, box(1.27, 0.03, 0.91, 0.012), trim, -0.05, 1.42, 0.15);
  part(g, cyl(0.075, 0.075, 0.05, 10), chrome, 0.51, 0.55, 0.15).rotation.z = Math.PI / 2;
  part(g, sphere(0.058, 8), mat("#fff6d0", { emissive: "#7a6a3a" }), 0.535, 0.55, 0.15).scale.x = 0.5;
  detail(() => {
    for (let i = 0; i < 6; i++) part(g, pyramid(0.045, 0.09), i % 2 ? trim : mat("#d9533f"), -0.5 + i * 0.18, 0.5, 0.52).scale.z = 0.25;
    for (let i = 0; i < 9; i++) part(g, sphere(0.02, 5), mat(["#f2c14e", "#fbf3e2", "#5c9b3c"][i % 3] ?? "#f2c14e"), -0.61 + i * 0.14, 1.395, 0.6);
  });
  wheel(g, 0.2, 0.1, -0.05, 0.5);
}

/** The unli rice station: a big rice cooker and a stack of plates under an UNLI RICE sign. */
export function createRiceStation(): THREE.Group {
  const g = new THREE.Group();
  part(g, box(0.7, 0.78, 0.45), mat("#f3e6d4"), 0, 0.41, 0);
  for (const x of [-0.165, 0.165]) { part(g, box(0.3, 0.6, 0.03, 0.012), mat("#e6d3b8"), x, 0.42, 0.225); part(g, sphere(0.018, 6), mat("#d2a64a", { rough: 0.35 }), x * 0.3, 0.45, 0.248); }
  part(g, box(0.78, 0.045, 0.52, 0.018), mat(PALETTE.wood), 0, 0.82, 0);
  // Cooker, heaped with rice.
  part(g, lathe([[0, 0.845], [0.15, 0.845], [0.18, 0.89], [0.18, 1.06], [0.165, 1.09], [0.15, 1.09], [0.14, 1.05]], 13), mat(PALETTE.white, { rough: 0.35 }), -0.12, 0, 0);
  part(g, cyl(0.182, 0.182, 0.03, 13), mat("#d9533f"), -0.12, 0.97, 0);
  part(g, dome(0.145, 0.5, 12), mat(PALETTE.rice), -0.12, 1.06, 0).scale.y = 0.55;
  part(g, slab(0.06, 0.03, 0.01), mat("#f2c14e", { emissive: "#f2c14e" }), -0.12, 0.905, 0.18);
  const paddle = part(g, capsule(0.013, 0.2, 6), mat(PALETTE.wood), -0.05, 1.18, 0.02);
  paddle.rotation.z = -0.6;
  for (let i = 0; i < 5; i++) part(g, lathe([[0, 0], [0.06, 0], [0.1, 0.018], [0.095, 0.021], [0, 0.01]], 12), mat(PALETTE.white), 0.2, 0.845 + i * 0.014, 0.05);
  for (const x of [-0.27, 0.27]) part(g, cyl(0.012, 0.012, 0.72, 6), mat(PALETTE.darkWood), x, 1.2, -0.18);
  part(g, box(0.66, 0.27, 0.025, 0.01), mat(PALETTE.darkWood), 0, 1.45, -0.18);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.22), flat(labelTexture("UNLI RICE", "#f2c14e", "#2b2622", "KAIN PA!")));
  sign.position.set(0, 1.45, -0.16);
  g.add(sign);
  g.userData.steam = new THREE.Vector3(-0.12, 1.2, 0);
  return g;
}

/** A tray of patis, toyo, suka and a little dish of calamansi, for each table. */
export function createCondiments(): THREE.Group {
  const g = new THREE.Group();
  part(g, box(0.25, 0.018, 0.13, 0.006), mat(PALETTE.wood));
  detail(() => { for (const z of [-0.062, 0.062]) part(g, slab(0.25, 0.022, 0.008), mat(PALETTE.darkWood), 0, 0.012, z); });
  // Patis, toyo and suka, each with a paper label.
  ([["#b5762a", -0.08, "#d94a3a"], ["#3a2a1e", 0, "#f2c14e"], ["#e3e9e4", 0.08, "#5c9b3c"]] as const).forEach(([c, x, cap]) => {
    part(g, lathe([[0, 0.01], [0.023, 0.01], [0.025, 0.075], [0.01, 0.105], [0.01, 0.125]], 8), mat(c, { rough: 0.3 }), x, 0, -0.025);
    part(g, cyl(0.0125, 0.0125, 0.022, 7), mat(cap), x, 0.133, -0.025);
    detail(() => { part(g, cyl(0.0256, 0.0252, 0.028, 8), mat("#fbf3e2"), x, 0.047, -0.025); });
  });
  part(g, lathe([[0, 0.01], [0.026, 0.01], [0.042, 0.03], [0.036, 0.03], [0, 0.018]], 9), mat(PALETTE.white), 0.03, 0, 0.032);
  for (let i = 0; i < 4; i++) part(g, sphere(0.0145, 6), mat(i % 2 ? "#a6d24f" : "#7fb83a"), 0.03 + Math.cos(i * 1.6) * 0.015, 0.034, 0.032 + Math.sin(i * 1.6) * 0.015);
  return g;
}

/** A woven banig placemat for one seat. */
export function createBanig(): THREE.Group {
  const g = new THREE.Group();
  part(g, slab(0.31, 0.004, 0.23), mat("#e3c27a"));
  for (const x of [-0.14, 0.14]) part(g, slab(0.014, 0.005, 0.23), mat("#c4652a"), x, 0, 0);
  detail(() => {
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2 === 0) part(g, slab(0.046, 0.005, 0.066), mat(j === 1 ? "#5c9b3c" : "#cfa04e"), -0.1 + i * 0.05, 0.0002, -0.072 + j * 0.072);
  });
  return g;
}

/** A string of fiesta banderitas: little triangle flags in many colours. */
export function createBanderitas(length: number, flags = Math.round(length / 0.28)): THREE.Group {
  const g = new THREE.Group();
  const colors = ["#d94a3a", "#f2c14e", "#2f6f99", "#5c9b3c", "#e2704f", "#fbf3e2", "#7a4a9a"];
  const shape = new THREE.Shape();
  shape.moveTo(-0.095, 0); shape.lineTo(0.095, 0); shape.lineTo(0, -0.19); shape.closePath();
  const cloth = new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: false });
  const drop = (t: number) => -Math.sin(t * Math.PI) * 0.18;
  for (let i = 0; i < flags; i++) {
    const t = i / Math.max(1, flags - 1);
    // Each flag flutters at its own angle.
    part(g, cloth, mat(colors[i % colors.length] ?? "#d94a3a"), -length / 2 + t * length, drop(t), 0).rotation.set(Math.sin(i * 2.3) * 0.3, Math.sin(i * 1.7) * 0.25, 0);
  }
  const line = Array.from({ length: 13 }, (_, i) => new THREE.Vector3(-length / 2 + (i / 12) * length, drop(i / 12), 0));
  part(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 24, 0.006, 4), mat("#fbf3e2"));
  return g;
}

/** A capiz-shell lamp: translucent pearly panels around a warm bulb. */
export function createCapizLamp(): THREE.Group {
  const g = new THREE.Group(), brass = mat("#d2a64a", { rough: 0.35 });
  part(g, cyl(0.005, 0.005, 0.4, 4), mat(PALETTE.ink), 0, 0.2, 0);
  part(g, lathe([[0.02, 0.05], [0.05, 0.02], [0.19, 0], [0.19, -0.018]], 12), brass);
  // Tiers of round shells, warm where the bulb is behind them.
  for (let row = 0; row < 4; row++) {
    const n = 12 - row * 2, r = 0.18 - row * 0.036;
    for (let i = 0; i < n; i++) {
      const a = ((i + (row % 2) / 2) / n) * Math.PI * 2;
      part(g, cyl(0.041, 0.041, 0.006, 9), (i + row) % 2 ? mat("#efe4cc", { rough: 0.45 }) : mat("#ffdc9a", { emissive: "#ffc061" }), Math.sin(a) * r, -0.06 - row * 0.066, Math.cos(a) * r).rotation.set(Math.PI / 2, 0, -a, "YXZ");
    }
  }
  for (const m of g.children.slice(2)) m.rotation.set(Math.PI / 2, Math.atan2(m.position.x, m.position.z), 0, "YXZ");
  part(g, sphere(0.035, 7), brass, 0, -0.32, 0);
  return g;
}

/** Mang Sorbetero's ice cream cart, parked outside. */
export function createSorbetesCart(): THREE.Group {
  const g = new THREE.Group(), chrome = mat(PALETTE.steel, { rough: 0.3 });
  part(g, box(0.92, 0.52, 0.5, 0.05), mat("#f2c14e"), 0, 0.6, 0);
  for (const [c, y] of [["#d94a3a", 0.4], ["#2f6f99", 0.81]] as const) part(g, box(0.96, 0.06, 0.54, 0.02), mat(c), 0, y, 0);
  detail(() => {
    // Painted diamonds and a scalloped skirt.
    for (let i = 0; i < 5; i++) for (const z of [0.252, -0.252]) part(g, slab(0.085, 0.085, 0.012), mat(["#d94a3a", "#fbf3e2", "#2f6f99"][i % 3] ?? "#d94a3a"), -0.34 + i * 0.17, 0.6, z).rotation.z = Math.PI / 4;
  });
  const flavours = ["#8a5ab0", "#fbf0c8", "#8a5a38"];
  for (let i = 0; i < 3; i++) {
    const x = -0.28 + i * 0.28;
    part(g, lathe([[0, 0.84], [0.1, 0.84], [0.1, 0.94], [0.112, 0.955], [0.09, 0.955]], 12), chrome, x, 0, 0);
    if (i < 2) { part(g, sphere(0.085, 9), mat(flavours[i] ?? "#fbf0c8"), x, 0.95, 0).scale.y = 0.6; continue; }
    part(g, dome(0.105, 0.5, 11), chrome, x, 0.955, 0).scale.y = 0.55;
    part(g, sphere(0.02, 6), mat(PALETTE.ink), x, 1.025, 0);
  }
  // A stack of cones.
  for (let i = 0; i < 3; i++) part(g, cyl(0.038, 0.008, 0.11, 8), mat("#dd9a45"), 0.0 + i * 0.012, 0.9 + i * 0.035, 0.18);
  for (const x of [-0.3, 0.3]) for (const z of [-0.27, 0.27]) wheel(g, 0.16, 0.06, x, z, "#d94a3a");
  for (const z of [-0.17, 0.17]) part(g, capsule(0.018, 0.34, 6), chrome, -0.58, 0.78, z).rotation.z = Math.PI / 2 - 0.25;
  part(g, capsule(0.02, 0.4, 6), mat(PALETTE.ink), -0.73, 0.82, 0).rotation.x = Math.PI / 2;
  part(g, cyl(0.015, 0.015, 1.1, 6), mat(PALETTE.darkWood), 0.42, 1.4, 0);
  umbrella(g, 0.42, 1.9, 0, 0.52, ["#e2704f", "#fbf3e2"]);
  return g;
}

/** A striped parasol, made of wedges. */
function umbrella(g: THREE.Group, x: number, y: number, z: number, r: number, colors: readonly [string, string]): void {
  for (let i = 0; i < 8; i++) {
    const wedge = new THREE.ConeGeometry(r, r * 0.45, 2, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4);
    part(g, wedge, mat(colors[i % 2] ?? colors[0]), x, y + r * 0.22, z);
    part(g, sphere(0.024, 5), mat(colors[(i + 1) % 2] ?? colors[1]), x + Math.sin((i / 8) * Math.PI * 2) * r, y, z + Math.cos((i / 8) * Math.PI * 2) * r);
  }
  part(g, sphere(0.03, 6), mat(PALETTE.darkWood), x, y + r * 0.46, z);
}

/** The reception, by kind of place: a cash box at the stall, a counter with a register, a host stand, a maître d' podium. */
export function createReception(stage: 0 | 1 | 2 | 3): THREE.Group {
  const g = new THREE.Group();
  switch (stage) {
    case 0: {
      crate(g, 0.58, 0.68, 0.42);
      part(g, box(0.64, 0.035, 0.48, 0.012), mat(PALETTE.wood), 0, 0.695, 0);
      // A biscuit tin of coins and a calculator.
      part(g, lathe([[0, 0.71], [0.075, 0.71], [0.075, 0.83], [0.068, 0.83], [0.068, 0.8]], 11), mat("#c9cdd1", { rough: 0.3 }), -0.15, 0, 0);
      part(g, cyl(0.077, 0.077, 0.05, 11), mat("#2f6f99"), -0.15, 0.77, 0);
      detail(() => { for (let i = 0; i < 6; i++) part(g, cyl(0.02, 0.02, 0.007, 7), mat(i % 2 ? "#d2a64a" : "#c9cdd1", { rough: 0.35 }), -0.15 + Math.cos(i * 2) * 0.034, 0.812, Math.sin(i * 2) * 0.034).rotation.x = 0.3; });
      part(g, box(0.13, 0.025, 0.17, 0.008), mat(PALETTE.ink), 0.12, 0.725, 0.02);
      detail(() => { part(g, slab(0.1, 0.004, 0.035), mat("#b9d3b0"), 0.12, 0.739, -0.035); for (let i = 0; i < 9; i++) part(g, slab(0.022, 0.006, 0.02), mat("#e9e4d8"), 0.088 + (i % 3) * 0.032, 0.739, 0.006 + Math.floor(i / 3) * 0.03); });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.18), flat(labelTexture("BAYAD DITO", "#fbf3e2", "#2b2622")));
      sign.position.set(0, 0.5, 0.23);
      g.add(sign);
      break;
    }
    case 1: {
      part(g, box(1.0, 0.95, 0.5), mat("#d9533f"), 0, 0.475, 0);
      part(g, slab(0.98, 0.1, 0.52), mat("#8f3b2f"), 0, 0.05, 0);
      for (const y of [0.36, 0.84]) part(g, box(1.02, 0.035, 0.53, 0.012), mat("#f2c14e"), 0, y, 0);
      part(g, box(1.08, 0.05, 0.58, 0.02), mat(PALETTE.wood), 0, 0.965, 0);
      createRegister(g, -0.2, 0.99, 0);
      // A candy jar and a lucky cat.
      part(g, lathe([[0, 0.99], [0.06, 0.99], [0.07, 1.03], [0.07, 1.12], [0.05, 1.14]], 10), mat("#dff1f5", { rough: 0.25 }), 0.36, 0, 0.08);
      part(g, cyl(0.052, 0.052, 0.025, 10), mat("#d94a3a"), 0.36, 1.15, 0.08);
      part(g, sphere(0.06, 8), mat(PALETTE.white), 0.18, 1.04, -0.02).scale.y = 1.1;
      part(g, sphere(0.05, 8), mat(PALETTE.white), 0.18, 1.13, -0.01);
      detail(() => { for (const k of [-1, 1]) { part(g, pyramid(0.018, 0.03), mat(PALETTE.white), 0.18 + k * 0.03, 1.18, -0.01); part(g, sphere(0.007, 4), mat(PALETTE.ink), 0.18 + k * 0.018, 1.135, 0.037); } part(g, capsule(0.016, 0.075, 6), mat(PALETTE.white), 0.235, 1.12, 0.0); part(g, torus(0.036, 0.008), mat("#d94a3a"), 0.18, 1.09, -0.01).rotation.x = Math.PI / 2; });
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.2), flat(labelTexture("CASHIER", "#f2c14e", "#2b2622")));
      sign.position.set(0, 0.6, 0.26);
      g.add(sign);
      break;
    }
    case 2: {
      part(g, box(0.6, 1.05, 0.45), mat("#f3e6d4"), 0, 0.525, 0);
      part(g, box(0.64, 0.1, 0.49, 0.02), mat("#2a7a6e"), 0, 0.05, 0);
      part(g, box(0.68, 0.05, 0.52, 0.02), mat("#38a89a"), 0, 1.07, 0);
      part(g, lathe([[0, 1.095], [0.04, 1.095], [0.055, 1.14], [0.035, 1.19], [0.04, 1.2]], 9), mat("#5aa9d6", { rough: 0.35 }), -0.2, 0, 0);
      for (let i = 0; i < 5; i++) part(g, sphere(0.034, 6), mat(["#ef8fa6", "#fbf3e2", "#f2c14e"][i % 3] ?? "#ef8fa6"), -0.2 + Math.cos(i * 1.3) * 0.04, 1.25 + (i % 2) * 0.03, Math.sin(i * 1.3) * 0.04);
      for (let i = 0; i < 4; i++) part(g, box(0.22, 0.02, 0.3), mat(["#38a89a", "#f2c14e"][i % 2] ?? "#38a89a"), 0.1, 1.1 + i * 0.02, 0);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), flat(labelTexture("PLEASE WAIT", "#fbf3e2", "#2a7a6e", "TO BE SEATED")));
      sign.position.set(0, 0.62, 0.23);
      g.add(sign);
      break;
    }
    case 3: {
      part(g, box(0.55, 1.1, 0.42), mat("#4a2a20"), 0, 0.55, 0);
      const brass = mat("#d2a64a", { rough: 0.35 });
      part(g, box(0.61, 0.1, 0.48, 0.02), mat("#331c15"), 0, 0.05, 0);
      part(g, box(0.4, 0.62, 0.03, 0.012), mat("#5e372a"), 0, 0.58, 0.21);
      part(g, torus(0.09, 0.012), brass, 0, 0.6, 0.23);
      part(g, box(0.62, 0.045, 0.5, 0.018), brass, 0, 1.12, 0);
      // The open reservations book and a brass lamp.
      for (const k of [-1, 1]) { part(g, box(0.17, 0.018, 0.24, 0.006), mat("#8f3b4b"), 0.07 + k * 0.083, 1.155, 0.02).rotation.z = k * 0.06; part(g, slab(0.15, 0.012, 0.215), mat("#fbf7ee"), 0.07 + k * 0.08, 1.168, 0.02).rotation.z = k * 0.06; }
      detail(() => { for (let i = 0; i < 5; i++) part(g, slab(0.11, 0.002, 0.004), mat("#8a8378"), 0.15, 1.18, -0.05 + i * 0.03).rotation.z = 0.06; part(g, slab(0.014, 0.004, 0.27), mat("#d94a3a"), 0.07, 1.178, 0.03); });
      part(g, cyl(0.055, 0.06, 0.018, 10), brass, -0.2, 1.15, 0);
      part(g, cyl(0.011, 0.011, 0.27, 6), brass, -0.2, 1.28, 0);
      part(g, lathe([[0.095, 1.4], [0.055, 1.5], [0, 1.5]], 11), mat("#fff1c2", { emissive: "#ffd36b" }), -0.2, 0, 0);
      break;
    }
  }
  return g;
}

function labelTexture(text: string, bg: string, fg: string, second?: string, width = 64): THREE.CanvasTexture {
  const h = second ? 24 : 16;
  return signTexture(width, h, (x) => {
    x.fillStyle = bg; x.fillRect(0, 0, width, h);
    x.strokeStyle = fg; x.lineWidth = 0.7; x.strokeRect(1, 1, width - 2, h - 2);
    x.fillStyle = fg; x.textBaseline = "middle"; x.textAlign = "center";
    x.font = signFont(second ? 9 : 10, 900);
    x.fillText(text, width / 2, second ? 8.5 : 8.6, width - 8);
    if (second) { x.font = signFont(7); x.fillText(second, width / 2, 17, width - 8); }
  });
}

const SHOPS = [
  { name: "SARI-SARI STORE", wall: "#f2c14e", sign: "#d94a3a" },
  { name: "PANADERYA", wall: "#f6e7c4", sign: "#a8641c" },
  { name: "VULCANIZING", wall: "#9fc3d6", sign: "#2b2622" },
  { name: "BARBERSHOP", wall: "#fbf3e2", sign: "#2f6f99" },
  { name: "WATER REFILLING", wall: "#bfe3ea", sign: "#2f6f99" },
  { name: "BOTIKA", wall: "#e8f1ee", sign: "#38a89a" },
  { name: "LAUNDRY SHOP", wall: "#f6c6d3", sign: "#7a4a9a" },
  { name: "COMPUTER SHOP", wall: "#d6cfbd", sign: "#26262b" },
  { name: "LOTTO OUTLET", wall: "#fbe9a6", sign: "#d94a3a" },
] as const;

/** A two-storey shophouse with a roll-up front, an awning, window grilles and a pixel sign. */
export function createShophouse(index: number, width: number): THREE.Group {
  const g = new THREE.Group();
  const shop = SHOPS[index % SHOPS.length] ?? SHOPS[0];
  const h = 3.2 + (index % 3) * 0.5, roofColor = ["#8f3b4b", "#2f6f99", "#5b6670"][index % 3] ?? "#8f3b4b";
  const white = mat(PALETTE.white), sign = mat(shop.sign), dim = mat(`#${new THREE.Color(shop.wall).multiplyScalar(0.84).getHexString()}`);
  part(g, slab(width, h, 3.6), mat(shop.wall), 0, h / 2, -1.8);
  part(g, slab(width + 0.02, 0.22, 3.62), dim, 0, 0.11, -1.8);
  part(g, box(width + 0.16, 0.14, 3.84, 0.04), mat(roofColor), 0, h + 0.06, -1.8);
  part(g, box(width + 0.04, 0.07, 0.1, 0.02), white, 0, 2.88, 0.02);
  // Corrugated roof ridges.
  detail(() => { for (let i = 0; i < 9; i++) part(g, slab(0.07, 0.035, 3.7), mat(roofColor), -width / 2 + 0.25 + (i * (width - 0.5)) / 8, h + 0.14, -1.8); });
  // Ground floor: open shop front with a roll-up door half up, and goods on the shelves inside.
  const front = width - 0.5;
  part(g, slab(front, 1.5, 0.05), mat("#3b3f46"), 0, 0.75, 0.01);
  for (let r = 0; r < 2; r++) {
    part(g, slab(front - 0.3, 0.04, 0.14), mat(PALETTE.wood), 0, 0.62 + r * 0.42, 0.08);
    for (let i = 0; i < 9; i++) part(g, box(0.17, 0.16 + ((i * 3 + r) % 4) * 0.035, 0.12, 0.02), mat(["#d94a3a", "#f2c14e", "#5aa9d6", "#7bb662", "#fbf3e2"][(i * 2 + r + index) % 5] ?? "#d94a3a"), -front / 2 + 0.32 + (i * (front - 0.64)) / 8, 0.75 + r * 0.42, 0.08);
  }
  part(g, box(front - 0.1, 0.5, 0.26, 0.03), dim, 0, 0.25, 0.14);
  part(g, box(front, 0.05, 0.36, 0.015), mat(PALETTE.wood), 0, 0.52, 0.16);
  const shutter = mat("#b9bcc0", { rough: 0.45 });
  for (let i = 0; i < 6; i++) part(g, slab(front, 0.085, 0.05 + (i % 2) * 0.02), shutter, 0, 1.55 + i * 0.1, 0.03);
  for (const x of [-front / 2 - 0.04, front / 2 + 0.04]) part(g, slab(0.08, 2.1, 0.09), white, x, 1.05, 0.03);
  // A striped awning, like yours.
  const n = Math.round(width / 0.4), sw = (width + 0.2) / n, awning = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const cloth = i % 2 ? white : sign, x = -width / 2 - 0.1 + (i + 0.5) * sw;
    part(awning, slab(sw, 0.04, 0.8), cloth, x, 0, 0);
    part(awning, slab(sw, 0.11, 0.025), cloth, x, -0.05, 0.4);
  }
  awning.position.set(0, 2.2, 0.4);
  awning.rotation.x = 0.18;
  g.add(awning);
  part(g, box(width - 0.3, 0.52, 0.05, 0.015), sign, 0, 2.55, 0.02);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.4, 0.42), flat(labelTexture(shop.name, "#fbf3e2", shop.sign, undefined, Math.round((16 * (width - 0.4)) / 0.42))));
  board.position.set(0, 2.55, 0.05);
  g.add(board);
  // Upstairs: a grilled window with an air conditioner under it, and one with a flower box.
  if (h > 3.4) {
    const y = h - 0.36;
    for (const side of [-1, 1]) {
      const x = side * width * 0.25;
      part(g, slab(0.94, 0.5, 0.03), mat("#9fd6e6", { rough: 0.3 }), x, y, 0.02);
      for (const dy of [-0.27, 0.27]) part(g, box(1.06, 0.06, 0.09, 0.015), white, x, y + dy, 0.04);
      for (const dx of [-0.5, 0, 0.5]) part(g, slab(0.05, 0.54, 0.07), white, x + dx, y, 0.04);
      if (side < 0) detail(() => { for (let i = 0; i < 6; i++) part(g, slab(0.016, 0.5, 0.016), mat(PALETTE.ink), x - 0.42 + i * 0.168, y, 0.1); });
      else { part(g, box(0.9, 0.11, 0.16, 0.02), mat(PALETTE.pot), x, y - 0.32, 0.13); for (let i = 0; i < 6; i++) part(g, sphere(0.08, 6), mat(i % 3 === 1 ? "#ef8fa6" : PALETTE.leaf), x - 0.35 + i * 0.14, y - 0.24, 0.13); }
    }
  }
  return g;
}

/** A taller building behind the block: apartments with a water tank on the roof. */
export function createBackBuilding(index: number, width: number): THREE.Group {
  const g = new THREE.Group();
  const h = 5 + (index % 3) * 1.6;
  const wall = ["#e8dcc8", "#d6cfbd", "#c9d9d4", "#efd8c0"][index % 4] ?? "#e8dcc8";
  const trim = mat(`#${new THREE.Color(wall).multiplyScalar(0.8).getHexString()}`), white = mat(PALETTE.white);
  part(g, slab(width, h, 4), mat(wall), 0, h / 2, 0);
  part(g, slab(width + 0.14, 0.24, 4.14), trim, 0, h + 0.02, 0);
  const floors = Math.floor(h / 1.4), cols = Math.floor(width / 1.3);
  for (let f = 0; f < floors; f++) {
    const y = 1 + f * 1.4;
    part(g, slab(width + 0.05, 0.07, 0.07), trim, 0, y - 0.55, 2.02);
    for (let w = 0; w < cols; w++) {
      const x = -width / 2 + 0.75 + w * 1.3, k = (f * 5 + w * 3 + index) % 7;
      part(g, slab(0.72, 0.68, 0.04), white, x, y, 2.01);
      part(g, slab(0.6, 0.55, 0.05), mat(k % 2 ? "#9fd6e6" : "#bfe3ea", { rough: 0.3 }), x, y, 2.02);
      part(g, slab(0.03, 0.55, 0.06), white, x, y, 2.03);
      part(g, slab(0.8, 0.05, 0.14), trim, x, y - 0.36, 2.06);
      // Lived in: air conditioners, and washing hung out to dry.
      if (k === 2) part(g, box(0.4, 0.28, 0.3, 0.03), mat("#dcdad2"), x + 0.1, y - 0.19, 2.15);
      if (k === 4) for (let i = 0; i < 4; i++) part(g, slab(0.13, 0.22 + (i % 2) * 0.06, 0.02), mat(["#e2704f", "#5aa9d6", "#fbf3e2", "#f2c14e"][i] ?? "#e2704f"), x - 0.25 + i * 0.165, y - 0.24, 2.24);
    }
  }
  // A water tank on legs.
  const tx = width / 4;
  for (const dx of [-0.3, 0.3]) for (const dz of [-0.3, 0.3]) part(g, slab(0.07, 0.5, 0.07), mat(PALETTE.darkSteel), tx + dx, h + 0.35, dz);
  part(g, lathe([[0, 0], [0.45, 0], [0.45, 0.25], [0.47, 0.28], [0.45, 0.31], [0.45, 0.55], [0.47, 0.58], [0.45, 0.61], [0.44, 0.78], [0.12, 0.94], [0, 0.94]], 12), mat("#2f6f99"), tx, h + 0.55, 0);
  return g;
}

/** A jeepney: long, chrome-trimmed and painted loud. `userData.speed` is set by the street. */
export function createJeepney(seed: number): THREE.Group {
  const g = new THREE.Group();
  const paint = ["#d94a3a", "#2f6f99", "#5c9b3c", "#f2c14e", "#7a4a9a"][seed % 5] ?? "#d94a3a", accent = seed % 5 === 3 ? "#d94a3a" : "#f2c14e";
  const body = mat(paint, { rough: 0.42 }), gold = mat(accent, { rough: 0.45 }), chrome = mat(PALETTE.steel, { rough: 0.22 }), cream = mat("#fbf3e2", { rough: 0.5 });
  // Long passenger body with an open band of windows.
  part(g, box(2.75, 0.62, 1.12, 0.07), body, -0.1, 0.72, 0);
  part(g, box(2.8, 0.09, 1.17, 0.03), chrome, -0.1, 0.42, 0);
  part(g, box(2.78, 0.06, 1.16, 0.02), gold, -0.1, 0.97, 0);
  part(g, box(2.35, 0.1, 0.9), mat("#6b2f2a"), -0.25, 1.05, 0);
  for (const z of [-0.53, 0.53]) for (let i = 0; i < 6; i++) part(g, box(0.06, 0.52, 0.05, 0.015), body, -1.42 + i * 0.44, 1.24, z);
  part(g, box(2.9, 0.12, 1.24, 0.055), cream, -0.12, 1.55, 0);
  part(g, box(2.94, 0.045, 1.28, 0.015), gold, -0.12, 1.5, 0);
  // Windscreen, visor and the signboard above it.
  const screen = part(g, slab(0.03, 0.44, 0.98), mat("#bfe3ea", { rough: 0.2 }), 1.12, 1.23, 0);
  screen.rotation.z = 0.12;
  part(g, slab(0.05, 0.46, 0.04), body, 1.13, 1.23, 0).rotation.z = 0.12;
  part(g, box(0.09, 0.2, 0.9, 0.03), gold, 1.3, 1.68, 0);
  // Hood, grille, headlights, bumper.
  part(g, box(0.72, 0.42, 0.86, 0.12), chrome, 1.5, 0.76, 0);
  part(g, box(0.06, 0.34, 0.6, 0.02), mat("#3b3f46"), 1.855, 0.74, 0);
  for (let i = 0; i < 6; i++) part(g, slab(0.03, 0.32, 0.03), chrome, 1.885, 0.74, -0.23 + i * 0.092);
  for (const z of [-0.45, 0.45]) {
    part(g, box(0.62, 0.12, 0.28, 0.055), body, 1.5, 0.56, z * 1.08);
    part(g, sphere(0.105, 9), chrome, 1.8, 0.78, z);
    part(g, sphere(0.08, 8), mat("#fff6d0", { emissive: "#8a7a45" }), 1.845, 0.78, z).scale.x = 0.7;
    part(g, cyl(0.01, 0.01, 0.24, 5), chrome, 1.3, 1.1, z * 1.3).rotation.x = z > 0 ? 0.6 : -0.6;
    part(g, box(0.03, 0.12, 0.09, 0.01), chrome, 1.3, 1.2, z * 1.45);
  }
  part(g, box(0.1, 0.1, 1.2, 0.04), chrome, 1.95, 0.42, 0);
  // The chrome horse on the hood.
  part(g, capsule(0.035, 0.17, 6), chrome, 1.56, 1.09, 0).rotation.z = Math.PI / 2 - 0.3;
  part(g, capsule(0.024, 0.11, 6), chrome, 1.65, 1.17, 0).rotation.z = -0.5;
  for (const x of [1.5, 1.6]) part(g, cyl(0.01, 0.01, 0.1, 5), chrome, x, 1.02, 0);
  // Painted stripes and stars along both sides, and a roof rack.
  for (const z of [-0.565, 0.565]) {
    part(g, slab(2.5, 0.05, 0.012), cream, -0.12, 0.62, z);
    for (let i = 0; i < 6; i++) part(g, pyramid(0.09, 0.16), mat([accent, "#fbf3e2", "#5aa9d6"][i % 3] ?? accent), -1.2 + i * 0.44, 0.79, z).scale.z = 0.16;
  }
  detail(() => {
    for (const z of [-0.5, 0.5]) { part(g, slab(1.8, 0.025, 0.025), chrome, -0.4, 1.76, z); for (let i = 0; i < 4; i++) part(g, slab(0.02, 0.16, 0.02), chrome, -1.25 + i * 0.57, 1.68, z); }
    if (seed % 2) for (const [x, c] of [[-0.9, "#c79a62"], [-0.5, "#2f6f99"], [0.0, "#c79a62"]] as const) part(g, box(0.34, 0.2, 0.5, 0.04), mat(c), x, 1.71, 0);
  });
  part(g, box(0.36, 0.05, 0.6, 0.02), chrome, -1.6, 0.36, 0);
  for (const x of [1.45, -1.0]) for (const z of [-0.52, 0.52]) wheel(g, 0.26, 0.16, x, z);
  return g;
}

/** A street lamp; `userData.bulb` lights up in the evening. */
export function createLamp(): THREE.Group {
  const g = new THREE.Group(), steel = mat("#4d555c");
  part(g, lathe([[0.15, 0], [0.15, 0.08], [0.09, 0.14], [0.075, 0.5], [0.05, 0.56], [0.045, 3.1]], 9), steel);
  part(g, torus(0.3, 0.028, Math.PI / 2), steel, -0.3, 2.95, 0);
  part(g, box(0.4, 0.06, 0.05), steel, -0.42, 3.23, 0);
  part(g, box(0.4, 0.07, 0.22, 0.03), steel, -0.62, 3.19, 0);
  const bulb = part(g, box(0.3, 0.05, 0.16), mat("#fff6d0", { emissive: "#000000" }), -0.62, 3.14, 0);
  g.userData.bulb = keepLive(bulb);
  return g;
}

/** A leafy mango tree. */
export function createTree(seed: number): THREE.Group {
  const g = new THREE.Group(), bark = mat("#8a6142"), greens = ["#5c9b3c", "#4f8a34", "#6fae48"];
  part(g, lathe([[0.26, 0], [0.17, 0.12], [0.13, 0.5], [0.12, 1.3]], 9), bark);
  for (const [a, tilt] of [[0.3, 0.6], [2.4, 0.7], [4.4, 0.55]] as const) { const b = part(g, cyl(0.04, 0.08, 0.7, 7), bark, Math.sin(a) * 0.2, 1.45, Math.cos(a) * 0.2); b.rotation.set(tilt, a, 0, "YXZ"); }
  // A full crown of overlapping leaf clumps, lighter toward the top.
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4 + seed, r = i < 6 ? 0.55 : i < 10 ? 0.33 : 0, y = i < 6 ? 1.72 : i < 10 ? 2.12 : 2.42, size = 0.4 + ((i * 7 + seed) % 3) * 0.05;
    part(g, sphere(size, 8), mat(i >= 9 ? "#7cba54" : greens[i % 3] ?? "#5c9b3c"), Math.sin(a) * r, y, Math.cos(a) * r).scale.y = 0.82;
  }
  // Ripe mangoes.
  detail(() => { for (let i = 0; i < 7; i++) { const a = i * 0.9 + seed; part(g, sphere(0.06, 6), mat(i % 3 ? "#f2b632" : "#d9d04a"), Math.sin(a) * 0.86, 1.52 + (i % 3) * 0.13, Math.cos(a) * 0.86).scale.y = 1.35; } });
  return g;
}
