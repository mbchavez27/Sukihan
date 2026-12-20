import * as THREE from "three";
import type { PropKind } from "../domain/layout";
import { PALETTE, box, cyl, keepLive, mat, part, sphere } from "./kit";

/**
 * Props that make it feel like a real Pinoy carinderia: the ulam chalkboard, the big kaldero of rice, a stand fan,
 * condiment trays (patis, toyo, suka, calamansi), banig placemats, a parked tricycle and the classic sign.
 * Signs and mats are tiny canvases drawn with nearest-neighbour filtering, so they read as pixel art.
 */

function pixelTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) { ctx.imageSmoothingEnabled = false; draw(ctx); }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const flat = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, toneMapped: false });

/** Chalkboard of today's ulam with prices, hand-lettered. */
function ulamTexture(items: ReadonlyArray<{ name: string; price: number }>): THREE.CanvasTexture {
  return pixelTexture(96, 72, (x) => {
    x.fillStyle = "#2f4a3a"; x.fillRect(0, 0, 96, 72);
    x.fillStyle = "#8a5a35"; x.fillRect(0, 0, 96, 3); x.fillRect(0, 69, 96, 3); x.fillRect(0, 0, 3, 72); x.fillRect(93, 0, 3, 72);
    x.fillStyle = "#f6e7c4"; x.font = "bold 9px monospace"; x.textBaseline = "top";
    x.fillText("ULAM NGAYON", 14, 6);
    x.fillStyle = "#f2c14e"; x.fillRect(14, 16, 68, 1);
    x.font = "7px monospace";
    items.slice(0, 6).forEach((it, i) => {
      x.fillStyle = "#fbf3e2"; x.fillText(it.name.slice(0, 12), 7, 21 + i * 8);
      x.fillStyle = "#f2c14e"; x.fillText(`P${it.price}`, 70, 21 + i * 8);
    });
  });
}

const bawalTexture = () => pixelTexture(64, 24, (x) => {
  x.fillStyle = "#fbf3e2"; x.fillRect(0, 0, 64, 24);
  x.fillStyle = "#d94a3a"; x.fillRect(0, 0, 64, 2); x.fillRect(0, 22, 64, 2);
  x.font = "bold 8px monospace"; x.textBaseline = "top"; x.fillText("BAWAL ANG", 9, 4);
  x.fillText("MANGUTANG!", 7, 13);
});

/** A woven banig mat: diagonal checks of buri palm colours. */
let banigMap: THREE.CanvasTexture | undefined;
const banigTexture = () => (banigMap ??= pixelTexture(16, 16, (x) => {
  const cols = ["#d9b46a", "#c4652a", "#e8d29a", "#5c9b3c"];
  for (let y = 0; y < 16; y++) for (let i = 0; i < 16; i++) {
    x.fillStyle = cols[((Math.floor((i + y) / 2) % 2) + (Math.floor((i - y + 32) / 4) % 2 ? 2 : 0)) % 4] ?? "#d9b46a";
    x.fillRect(i, y, 1, 1);
  }
}));

export function createProp(kind: PropKind, menu: ReadonlyArray<{ name: string; price: number }> = []): THREE.Group {
  const g = new THREE.Group();
  switch (kind) {
    case "ulam-board": {
      part(g, box(1.3, 0.98, 0.05), mat(PALETTE.darkWood), 0, 0, 0);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), flat(ulamTexture(menu)));
      face.position.z = 0.03;
      g.add(face);
      g.position.y = 1.3;
      break;
    }
    case "a-frame": {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.48), flat(ulamTexture(menu)));
      face.position.set(0, 0.62, 0.17);
      face.rotation.x = -0.25;
      g.add(face);
      part(g, box(0.68, 0.8, 0.03), mat(PALETTE.darkWood), 0, 0.45, 0.12).rotation.x = -0.25;
      part(g, box(0.68, 0.8, 0.03), mat(PALETTE.darkWood), 0, 0.45, -0.12).rotation.x = 0.25;
      break;
    }
    case "kaldero": {
      part(g, cyl(0.28, 0.24, 0.38, 14), mat("#8a8f94", { rough: 0.35 }), 0, 0.62, 0);
      part(g, cyl(0.29, 0.29, 0.04, 14), mat("#6f767d", { rough: 0.35 }), 0, 0.83, 0);
      part(g, sphere(0.04, 6), mat(PALETTE.ink), 0, 0.87, 0);
      part(g, box(0.5, 0.43, 0.5), mat(PALETTE.darkWood), 0, 0.215, 0);
      g.userData.steam = new THREE.Vector3(0, 0.95, 0);
      break;
    }
    case "fan": {
      part(g, cyl(0.16, 0.18, 0.04, 10), mat(PALETTE.ink), 0, 0.02, 0);
      part(g, cyl(0.02, 0.02, 1.2, 6), mat(PALETTE.darkSteel), 0, 0.62, 0);
      const head = new THREE.Group();
      head.position.y = 1.25;
      part(head, cyl(0.24, 0.24, 0.05, 16), mat("#9fd6e6", { opacity: 0.55 }), 0, 0, 0.04).rotation.x = Math.PI / 2;
      const blades = new THREE.Group();
      for (let i = 0; i < 3; i++) { const b = part(blades, box(0.07, 0.2, 0.01), mat("#5aa9d6"), 0, 0.1, 0); b.position.set(Math.sin((i * 2 * Math.PI) / 3) * 0.1, Math.cos((i * 2 * Math.PI) / 3) * 0.1, 0); b.rotation.z = -(i * 2 * Math.PI) / 3; }
      blades.position.z = 0.04;
      head.add(blades);
      part(head, sphere(0.06, 6), mat(PALETTE.darkSteel), 0, 0, -0.04);
      g.add(head);
      g.userData.blades = blades;
      g.userData.head = keepLive(head);
      break;
    }
    case "water": {
      part(g, box(0.36, 0.8, 0.36), mat(PALETTE.white), 0, 0.4, 0);
      part(g, cyl(0.15, 0.15, 0.42, 12), mat("#9fd6e6", { opacity: 0.75 }), 0, 1.02, 0);
      part(g, box(0.06, 0.05, 0.06), mat("#5aa9d6"), -0.08, 0.62, 0.2);
      part(g, box(0.06, 0.05, 0.06), mat(PALETTE.coral), 0.08, 0.62, 0.2);
      break;
    }
    case "tricycle": {
      // Motorcycle with a covered sidecar, in classic Pinoy colours.
      const body = mat("#2f6f99"), trim = mat("#f2c14e"), tyre = mat(PALETTE.ink);
      part(g, box(0.9, 0.12, 0.25), body, -0.15, 0.45, -0.5);
      part(g, box(0.25, 0.3, 0.22), mat(PALETTE.darkSteel), -0.1, 0.62, -0.5);
      part(g, cyl(0.02, 0.02, 0.5, 5), mat(PALETTE.darkSteel), 0.3, 0.8, -0.5).rotation.z = 0.3;
      part(g, box(0.06, 0.04, 0.5), mat(PALETTE.darkSteel), 0.38, 1.02, -0.5);
      part(g, box(1.1, 0.55, 0.75), body, -0.05, 0.6, 0.15);
      part(g, box(1.15, 0.08, 0.8), trim, -0.05, 0.9, 0.15);
      part(g, box(1.1, 0.5, 0.06), mat("#9fd6e6", { opacity: 0.6 }), -0.05, 1.18, 0.15).position.z = -0.2;
      part(g, box(1.2, 0.06, 0.85), mat(PALETTE.coral), -0.05, 1.45, 0.15);
      for (const [x, z] of [[0.45, -0.5], [-0.55, -0.5], [-0.05, 0.5]] as const) part(g, cyl(0.2, 0.2, 0.1, 12), tyre, x, 0.2, z).rotation.x = Math.PI / 2;
      break;
    }
    case "bawal": {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.3), flat(bawalTexture()));
      g.add(face);
      break;
    }
  }
  return g;
}

/** A tray of patis, toyo, suka and a little dish of calamansi, for each table. */
export function createCondiments(): THREE.Group {
  const g = new THREE.Group();
  part(g, box(0.24, 0.02, 0.12), mat(PALETTE.wood), 0, 0, 0);
  [["#b5762a", -0.08], ["#3a2a1e", 0], ["#e8eef0", 0.08]].forEach(([c, x]) => {
    part(g, cyl(0.022, 0.026, 0.11, 6), mat(String(c), { rough: 0.3 }), Number(x), 0.065, -0.02);
    part(g, cyl(0.012, 0.012, 0.03, 5), mat("#d94a3a"), Number(x), 0.135, -0.02);
  });
  part(g, cyl(0.04, 0.03, 0.02, 8), mat(PALETTE.white), 0.0, 0.02, 0.04);
  for (let i = 0; i < 3; i++) part(g, sphere(0.014, 5), mat("#a6d24f"), -0.015 + i * 0.015, 0.035, 0.04);
  return g;
}

/** A woven banig placemat for one seat. */
export function createBanig(): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.22), new THREE.MeshStandardMaterial({ map: banigTexture(), roughness: 0.9 }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

/** A string of fiesta banderitas: little triangle flags in many colours. */
export function createBanderitas(length: number, flags = Math.round(length / 0.28)): THREE.Group {
  const g = new THREE.Group();
  const colors = ["#d94a3a", "#f2c14e", "#2f6f99", "#5c9b3c", "#e2704f", "#fbf3e2", "#7a4a9a"];
  const shape = new THREE.Shape();
  shape.moveTo(-0.09, 0); shape.lineTo(0.09, 0); shape.lineTo(0, -0.16); shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  for (let i = 0; i < flags; i++) {
    const t = i / Math.max(1, flags - 1);
    const f = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide, toneMapped: false }));
    f.position.set(-length / 2 + t * length, -Math.sin(t * Math.PI) * 0.18, 0);
    g.add(f);
  }
  return g;
}

/** A capiz-shell lamp: translucent pearly panels around a warm bulb. */
export function createCapizLamp(): THREE.Group {
  const g = new THREE.Group();
  part(g, cyl(0.005, 0.005, 0.4, 4), mat(PALETTE.ink), 0, 0.2, 0);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const p = part(g, box(0.07, 0.07, 0.005), mat("#f4eee0", { emissive: "#ffe3b0", opacity: 0.9 }), Math.cos(a) * (0.16 - row * 0.03), -0.05 - row * 0.08, Math.sin(a) * (0.16 - row * 0.03));
    p.rotation.y = -a;
  }
  part(g, sphere(0.05, 6), mat("#fff1c2", { emissive: "#ffd36b" }), 0, -0.1, 0);
  return g;
}

/** Mang Sorbetero's ice cream cart, parked outside. */
export function createSorbetesCart(): THREE.Group {
  const g = new THREE.Group();
  part(g, box(0.9, 0.55, 0.5), mat("#f2c14e"), 0, 0.6, 0);
  for (const [c, y] of [["#d94a3a", 0.42], ["#2f6f99", 0.78]] as const) part(g, box(0.92, 0.06, 0.52), mat(c), 0, y, 0);
  for (let i = 0; i < 3; i++) part(g, cyl(0.1, 0.1, 0.12, 10), mat(PALETTE.darkSteel, { rough: 0.3 }), -0.28 + i * 0.28, 0.94, 0);
  for (const x of [-0.3, 0.3]) part(g, cyl(0.15, 0.15, 0.06, 12), mat(PALETTE.ink), x, 0.15, 0.27).rotation.x = Math.PI / 2;
  part(g, cyl(0.015, 0.015, 1.1, 5), mat(PALETTE.darkWood), 0.42, 1.4, 0);
  part(g, cyl(0.45, 0.05, 0.25, 8), mat(PALETTE.coral), 0.42, 1.95, 0);
  return g;
}

/** The reception, by kind of place: a cash box at the stall, a counter with a register, a host stand, a maître d' podium. */
export function createReception(stage: 0 | 1 | 2 | 3): THREE.Group {
  const g = new THREE.Group();
  switch (stage) {
    case 0: {
      part(g, box(0.6, 0.7, 0.45), mat(PALETTE.wood), 0, 0.35, 0);
      part(g, cyl(0.07, 0.07, 0.14, 8), mat("#c9cdd1", { rough: 0.3 }), -0.15, 0.77, 0);
      part(g, box(0.16, 0.02, 0.12), mat(PALETTE.ink), 0.12, 0.71, 0);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.18), flat(labelTexture("BAYAD DITO", "#fbf3e2", "#2b2622")));
      sign.position.set(0, 0.5, 0.23);
      g.add(sign);
      break;
    }
    case 1: {
      part(g, box(1.0, 0.95, 0.5), mat("#d9533f"), 0, 0.475, 0);
      part(g, box(1.05, 0.04, 0.55), mat(PALETTE.wood), 0, 0.97, 0);
      part(g, box(0.34, 0.2, 0.3), mat("#3b3f46"), -0.2, 1.09, 0);
      part(g, box(0.3, 0.06, 0.02), mat("#9fe3dc", { emissive: "#6fd1c4" }), -0.2, 1.16, 0.16);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.2), flat(labelTexture("CASHIER", "#f2c14e", "#2b2622")));
      sign.position.set(0, 0.6, 0.26);
      g.add(sign);
      break;
    }
    case 2: {
      part(g, box(0.6, 1.05, 0.45), mat("#f3e6d4"), 0, 0.525, 0);
      part(g, box(0.66, 0.04, 0.5), mat("#38a89a"), 0, 1.07, 0);
      for (let i = 0; i < 4; i++) part(g, box(0.22, 0.02, 0.3), mat(["#38a89a", "#f2c14e"][i % 2] ?? "#38a89a"), 0.1, 1.1 + i * 0.02, 0);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), flat(labelTexture("PLEASE WAIT", "#fbf3e2", "#2a7a6e", "TO BE SEATED")));
      sign.position.set(0, 0.62, 0.23);
      g.add(sign);
      break;
    }
    case 3: {
      part(g, box(0.55, 1.1, 0.42), mat("#4a2a20"), 0, 0.55, 0);
      part(g, box(0.6, 0.04, 0.48), mat("#c8a46a"), 0, 1.12, 0);
      part(g, box(0.32, 0.03, 0.24), mat("#8f3b4b"), 0.05, 1.16, 0);
      part(g, cyl(0.015, 0.015, 0.3, 5), mat("#c8a46a"), -0.2, 1.28, 0);
      part(g, cyl(0.08, 0.05, 0.08, 8), mat("#fff1c2", { emissive: "#ffd36b" }), -0.2, 1.45, 0);
      break;
    }
  }
  return g;
}

function labelTexture(text: string, bg: string, fg: string, second?: string): THREE.CanvasTexture {
  return pixelTexture(64, second ? 24 : 16, (x) => {
    x.fillStyle = bg; x.fillRect(0, 0, 64, 24);
    x.fillStyle = fg; x.font = "bold 7px monospace"; x.textBaseline = "top"; x.textAlign = "center";
    x.fillText(text, 32, 4);
    if (second) x.fillText(second, 32, 13);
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
  const h = 3.2 + (index % 3) * 0.5;
  part(g, box(width, h, 3.6), mat(shop.wall), 0, h / 2, -1.8);
  part(g, box(width + 0.1, 0.12, 3.8), mat(["#8f3b4b", "#2f6f99", "#5b6670"][index % 3] ?? "#8f3b4b"), 0, h + 0.06, -1.8);
  // Ground floor: open shop front with a roll-up door half up.
  part(g, box(width - 0.5, 1.5, 0.05), mat("#3b3f46"), 0, 0.75, 0.01);
  part(g, box(width - 0.5, 0.6, 0.06), mat("#b9bcc0", { rough: 0.4 }), 0, 1.8, 0.02);
  part(g, box(width + 0.2, 0.06, 0.8), mat(shop.sign), 0, 2.2, 0.4).rotation.x = 0.15;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.4, 0.42), flat(labelTexture(shop.name, "#fbf3e2", shop.sign)));
  sign.position.set(0, 2.55, 0.03);
  g.add(sign);
  // Upstairs: a window with grilles and a potted plant.
  part(g, box(1.0, 0.7, 0.04), mat("#9fd6e6"), -width / 4, h - 0.8, 0.02);
  for (let i = 0; i < 4; i++) part(g, box(0.02, 0.7, 0.06), mat(PALETTE.ink), -width / 4 - 0.4 + i * 0.27, h - 0.8, 0.05);
  part(g, cyl(0.1, 0.08, 0.15, 6), mat(PALETTE.pot), width / 4, h - 1.1, 0.12);
  part(g, sphere(0.16, 6), mat(PALETTE.leaf), width / 4, h - 0.95, 0.12);
  return g;
}

/** A taller building behind the block: apartments with a water tank on the roof. */
export function createBackBuilding(index: number, width: number): THREE.Group {
  const g = new THREE.Group();
  const h = 5 + (index % 3) * 1.6;
  const wall = ["#e8dcc8", "#d6cfbd", "#c9d9d4", "#efd8c0"][index % 4] ?? "#e8dcc8";
  part(g, box(width, h, 4), mat(wall), 0, h / 2, 0);
  for (let f = 0; f < Math.floor(h / 1.4); f++) for (let w = 0; w < Math.floor(width / 1.3); w++) {
    part(g, box(0.6, 0.55, 0.04), mat(f % 2 ? "#9fd6e6" : "#bfe3ea"), -width / 2 + 0.75 + w * 1.3, 1 + f * 1.4, 2.02);
  }
  part(g, cyl(0.45, 0.45, 0.8, 10), mat("#2f6f99"), width / 4, h + 0.55, 0);
  part(g, box(0.1, 0.4, 0.1), mat(PALETTE.darkSteel), width / 4, h + 0.15, 0);
  return g;
}

/** A jeepney: long, chrome-trimmed and painted loud. `userData.speed` is set by the street. */
export function createJeepney(seed: number): THREE.Group {
  const g = new THREE.Group();
  const body = ["#d94a3a", "#2f6f99", "#5c9b3c", "#f2c14e", "#7a4a9a"][seed % 5] ?? "#d94a3a";
  part(g, box(2.8, 0.75, 1.1), mat(body), 0, 0.75, 0);
  part(g, box(2.85, 0.08, 1.15), mat("#c9cdd1", { rough: 0.25 }), 0, 0.38, 0);
  part(g, box(2.4, 0.45, 1.05), mat("#9fd6e6", { opacity: 0.7 }), -0.15, 1.35, 0);
  part(g, box(2.9, 0.08, 1.2), mat("#fbf3e2"), -0.1, 1.6, 0);
  part(g, box(0.5, 0.55, 1.1), mat("#c9cdd1", { rough: 0.25 }), 1.55, 0.7, 0);
  part(g, box(0.06, 0.4, 0.3), mat("#f2c14e"), 1.8, 0.75, 0);
  for (let i = 0; i < 6; i++) part(g, box(0.3, 0.06, 0.02), mat(["#f2c14e", "#fbf3e2", "#d94a3a"][i % 3] ?? "#f2c14e"), -1.2 + i * 0.45, 1.0, 0.56);
  part(g, box(0.1, 0.35, 0.1), mat("#c9cdd1"), 1.4, 1.85, 0.4);
  for (const [x, z] of [[1.1, 0.55], [1.1, -0.55], [-1.0, 0.55], [-1.0, -0.55]] as const) part(g, cyl(0.24, 0.24, 0.15, 12), mat(PALETTE.ink), x, 0.24, z).rotation.x = Math.PI / 2;
  return g;
}

/** A street lamp; `userData.bulb` lights up in the evening. */
export function createLamp(): THREE.Group {
  const g = new THREE.Group();
  part(g, cyl(0.05, 0.07, 3.2, 6), mat(PALETTE.darkSteel), 0, 1.6, 0);
  part(g, box(0.7, 0.05, 0.05), mat(PALETTE.darkSteel), -0.3, 3.15, 0);
  const bulb = part(g, box(0.3, 0.08, 0.16), mat("#fff6d0", { emissive: "#000000" }), -0.6, 3.1, 0);
  g.userData.bulb = keepLive(bulb);
  return g;
}

/** A leafy mango tree. */
export function createTree(seed: number): THREE.Group {
  const g = new THREE.Group();
  part(g, cyl(0.12, 0.18, 1.4, 6), mat(PALETTE.darkWood), 0, 0.7, 0);
  for (let i = 0; i < 4; i++) part(g, sphere(0.55 + (i % 2) * 0.15, 7), mat(i % 2 ? "#5c9b3c" : "#4f8a34"), Math.sin(i * 2 + seed) * 0.35, 1.7 + (i % 2) * 0.3, Math.cos(i * 2 + seed) * 0.35);
  return g;
}
