import * as THREE from "three";
import { createBanderitas, createCapizLamp, createSorbetesCart } from "./carinderia";
import type { DecorId } from "@/features/restaurant";
import { PALETTE, bake, box, capsule, cyl, detail, keepLive, lathe, mat, part, pyramid, slab, sphere, torus } from "./kit";
import { createPlant } from "./furniture";

/** Five-point star lantern with tassels, the Christmas parol. */
function parol(color: string): THREE.Group {
  const g = new THREE.Group();
  const glow = (c: string) => mat(c, { emissive: c }), paper = (c: string) => mat(c), pale = `#${new THREE.Color(color).lerp(new THREE.Color("#fff4d0"), 0.35).getHexString()}`;
  // Each arm is a four-sided spike, so the star has real facets front and back.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const arm = part(g, pyramid(0.105, 0.24), paper(color), Math.sin(a) * 0.175, Math.cos(a) * 0.175, 0);
    arm.rotation.z = -a;
    arm.scale.z = 0.6;
  }
  part(g, sphere(0.062, 9), glow("#ffe9a8"), 0, 0, 0.035);
  part(g, torus(0.29, 0.011), paper("#f2c14e"), 0, 0, 0);
  detail(() => { for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; part(g, sphere(0.021, 6), glow(i % 2 ? "#fff4d0" : color), Math.sin(a) * 0.29, Math.cos(a) * 0.29, 0.012); } });
  // Two paper tassels.
  for (const side of [-1, 1]) {
    part(g, sphere(0.034, 7), paper("#f2c14e"), side * 0.17, -0.25, 0);
    for (let k = -1; k <= 1; k++) part(g, slab(0.014, 0.24, 0.006), paper(k ? pale : color), side * 0.17 + k * 0.021, -0.39, 0).rotation.z = k * 0.09;
  }
  part(g, cyl(0.006, 0.006, 0.6, 4), mat(PALETTE.ink), 0, 0.58, 0);
  return g;
}

function muralTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 256;
  const x = c.getContext("2d");
  if (x) {
    x.fillStyle = "#9fd6e6"; x.fillRect(0, 0, 512, 256);
    x.fillStyle = "#f6c560"; x.beginPath(); x.arc(420, 70, 36, 0, 7); x.fill();
    x.fillStyle = "#6fae5a"; x.beginPath(); x.moveTo(0, 190); x.lineTo(120, 90); x.lineTo(230, 180); x.lineTo(330, 110); x.lineTo(512, 200); x.lineTo(512, 256); x.lineTo(0, 256); x.fill();
    x.fillStyle = "#c9c0aa"; x.fillRect(0, 210, 512, 46);
    // A jeepney: long body, roof rack, windows, wheels.
    x.fillStyle = "#e2704f"; x.fillRect(110, 140, 260, 70);
    x.fillStyle = "#f2c14e"; x.fillRect(110, 128, 260, 14); x.fillRect(370, 160, 40, 50);
    x.fillStyle = "#cfe9ee"; for (let i = 0; i < 6; i++) x.fillRect(122 + i * 40, 150, 30, 24);
    x.fillStyle = "#2b2622"; for (const cx of [160, 330]) { x.beginPath(); x.arc(cx, 212, 18, 0, 7); x.fill(); }
    x.lineWidth = 8; x.strokeStyle = "#2b2622"; x.strokeRect(4, 4, 504, 248);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function aquarium(): THREE.Group {
  const g = new THREE.Group(), wood = mat(PALETTE.darkWood);
  part(g, box(1.14, 0.64, 0.5), wood, 0, 0.35, 0);
  for (const x of [-0.27, 0.27]) { part(g, box(0.5, 0.5, 0.03, 0.012), mat("#8a5f40"), x, 0.35, 0.25); part(g, sphere(0.022, 6), mat("#d2a64a", { rough: 0.35 }), x - Math.sign(x) * 0.19, 0.38, 0.275); }
  for (const y of [0.69, 1.31]) part(g, box(1.12, 0.045, 0.52, 0.012), mat(PALETTE.ink), 0, y, 0);
  part(g, slab(1.04, 0.07, 0.44), mat("#e8d29a"), 0, 0.745, 0);
  // Weeds, rocks and a little clay pot for the fish to hide in.
  for (let i = 0; i < 6; i++) { const x = -0.44 + i * 0.17; part(g, capsule(0.02, 0.2 + (i % 3) * 0.08, 6), mat(i % 2 ? "#5c9b3c" : "#3f8a5a"), x, 0.87 + (i % 3) * 0.03, -0.12).rotation.z = Math.sin(i * 2) * 0.2; }
  for (const [x, r] of [[-0.3, 0.07], [0.36, 0.09], [0.24, 0.05]] as const) part(g, sphere(r, 7), mat("#9a948a"), x, 0.79, 0.06).scale.y = 0.7;
  part(g, lathe([[0.03, 0], [0.075, 0.03], [0.07, 0.1], [0.05, 0.11]], 9), mat(PALETTE.pot), 0.02, 0.84, 0.05).rotation.z = 1.2;
  const water = part(g, slab(1.08, 0.58, 0.48), mat("#5ec2d6", { opacity: 0.32, emissive: "#1f7f98" }), 0, 1.0, 0);
  water.castShadow = false;
  const fish = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const f = new THREE.Group(), c = mat(["#ff9f43", "#f2c14e", "#e2604f"][i % 3] ?? "#ff9f43");
    part(f, sphere(0.05, 8), c).scale.set(1.5, 1, 0.6);
    const tail = part(f, pyramid(0.045, 0.07), c, -0.095, 0, 0);
    tail.rotation.z = -Math.PI / 2;
    tail.scale.z = 0.3;
    detail(() => { for (const z of [-0.026, 0.026]) part(f, sphere(0.009, 5), mat(PALETTE.ink), 0.045, 0.012, z); part(f, sphere(0.03, 6), mat("#fff4d0"), 0.012, 0, 0).scale.set(0.35, 1.45, 1.02); });
    f.position.set(-0.26 + i * 0.13, 0.95 + (i % 3) * 0.1, -0.05 + (i % 2) * 0.11);
    if (i % 2) f.rotation.y = Math.PI;
    fish.add(f);
  }
  bake(fish);
  g.add(fish);
  g.userData.fish = keepLive(fish);
  return g;
}

function chandelier(): THREE.Group {
  const g = new THREE.Group(), brass = mat("#d2a64a", { rough: 0.3 });
  part(g, cyl(0.012, 0.012, 0.6, 5), mat(PALETTE.ink), 0, 0.36, 0);
  part(g, lathe([[0, -0.12], [0.03, -0.1], [0.055, -0.04], [0.03, 0.02], [0.07, 0.06], [0.025, 0.12], [0.02, 0.2]], 10), brass);
  part(g, torus(0.35, 0.016), brass, 0, 0, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, x = Math.cos(a) * 0.35, z = Math.sin(a) * 0.35;
    part(g, cyl(0.011, 0.011, 0.34, 5), brass, x / 2, 0.01, z / 2).rotation.set(0, -a, Math.PI / 2, "YXZ");
    part(g, lathe([[0, 0], [0.028, 0], [0.045, 0.025], [0.02, 0.03]], 8), brass, x, 0.01, z);
    part(g, cyl(0.017, 0.017, 0.07, 7), mat("#fbf3e2"), x, 0.07, z);
    part(g, lathe([[0, 0], [0.024, 0.02], [0.018, 0.05], [0, 0.085]], 8), mat("#fff2c2", { emissive: "#ffcf6b" }), x, 0.105, z);
    detail(() => { part(g, sphere(0.018, 6), mat("#dff1f5", { rough: 0.2 }), x, -0.045, z).scale.y = 1.6; part(g, sphere(0.014, 6), mat("#dff1f5", { rough: 0.2 }), x * 0.5, -0.05, z * 0.5).scale.y = 1.6; });
  }
  return g;
}

/**
 * Builds one decoration sized for a room. `width`/`depth` let wall pieces span the room,
 * and `walls` tells pieces whether they hang on a wall or stand on the stall's poles.
 */
export function createDecor(id: Exclude<DecorId, "signboard">, room: { width: number; depth: number; walls: boolean }): THREE.Group {
  const g = new THREE.Group();
  switch (id) {
    case "plants": {
      // A pair of pots, one tall and one short, standing wherever the floor plan puts them.
      const tall = createPlant(1.1), short = createPlant(0.9);
      tall.position.x = -0.25;
      short.position.x = 0.25;
      g.add(tall, short);
      return g;
    }
    case "parol": {
      [-1, 0, 1].forEach((k, i) => {
        const p = parol(["#e2704f", "#f2c14e", "#5aa9d6"][i] ?? "#e2704f");
        p.position.set(k * room.width * 0.3, 2.3, 0);
        g.add(p);
      });
      return g;
    }
    case "lights": {
      const bulbs = Math.round(room.depth / 0.35);
      for (let i = 0; i < bulbs; i++) {
        const z = -room.depth / 2 + 0.2 + i * 0.35;
        detail(() => { part(g, cyl(0.02, 0.024, 0.035, 6), mat("#3f5a3a"), 0.05, 2.0 + Math.sin(i * 1.3) * 0.06, z); });
        part(g, sphere(0.045, 7), mat(["#ffd36b", "#ff9f6b", "#9fe3dc", "#f6a7c1"][i % 4] ?? "#ffd36b", { emissive: "#ffcf6b" }), 0.05, 1.95 + Math.sin(i * 1.3) * 0.06, z);
      }
      const cable = Array.from({ length: bulbs }, (_, i) => new THREE.Vector3(0.05, 2.02 + Math.sin(i * 1.3) * 0.06, -room.depth / 2 + 0.2 + i * 0.35));
      part(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cable), bulbs * 2, 0.008, 4), mat("#3f5a3a"));
      return g;
    }
    case "mural": {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshBasicMaterial({ map: muralTexture(), toneMapped: false }));
      m.rotation.y = Math.PI / 2;
      // Stands off the wall far enough to cover a window and its curtains.
      m.position.set(0.05, 1.25, 0);
      g.add(m);
      for (const y of [0.58, 1.92]) part(g, box(0.1, 0.07, 2.74, 0.02), mat(PALETTE.darkWood), 0.03, y, 0);
      for (const z of [-1.33, 1.33]) part(g, box(0.1, 1.4, 0.07, 0.02), mat(PALETTE.darkWood), 0.03, 1.25, z);
      return g;
    }
    case "aircon": {
      part(g, box(0.25, 0.32, 0.95, 0.07), mat(PALETTE.white, { rough: 0.55 }), 0, 1.9, 0);
      for (const y of [1.79, 1.815]) part(g, slab(0.02, 0.012, 0.8), mat(PALETTE.darkSteel), 0.122, y, 0).rotation.z = 0.4;
      detail(() => { part(g, slab(0.006, 0.03, 0.09), mat("#9fe3dc", { emissive: "#4fd1a8" }), 0.127, 1.93, 0.34); part(g, slab(0.006, 0.006, 0.86), mat("#d6d2c6"), 0.127, 1.97, 0); });
      return g;
    }
    case "aquarium": {
      const a = aquarium();
      a.rotation.y = -Math.PI / 2;
      g.add(a);
      g.userData.fish = a.userData.fish;
      return g;
    }
    case "chandelier": {
      const c = chandelier();
      c.position.y = 2.7;
      g.add(c);
      return g;
    }
    case "banderitas": {
      // Several strings criss-crossing over the dining room.
      for (let i = 0; i < 3; i++) {
        const b = createBanderitas(room.width - 0.4);
        b.position.set(0, 2.45 - (i % 2) * 0.08, (i - 1) * room.depth * 0.22);
        g.add(b);
      }
      return g;
    }
    case "sorbetes": {
      const c = createSorbetesCart();
      c.rotation.y = 0.3;
      g.add(c);
      return g;
    }
    case "capiz": {
      [-1, 0, 1].forEach((k) => {
        const l = createCapizLamp();
        l.position.set(k * room.width * 0.28, 2.45, 0);
        g.add(l);
      });
      return g;
    }
  }
}
