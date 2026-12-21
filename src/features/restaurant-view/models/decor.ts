import { createBanderitas, createCapizLamp, createSorbetesCart } from "./carinderia";
import * as THREE from "three";
import type { DecorId } from "@/features/restaurant";
import { PALETTE, box, cyl, keepLive, mat, part, sphere } from "./kit";
import { createPlant } from "./furniture";

/** Five-point star lantern with tassels, the Christmas parol. */
function parol(color: string): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.12 : 0.28, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false }), mat(color, { emissive: color }));
  star.position.z = -0.03;
  g.add(star);
  for (const x of [-0.08, 0, 0.08]) part(g, box(0.02, 0.35, 0.02), mat("#f2c14e", { emissive: "#f2c14e" }), x, -0.4, 0);
  part(g, cyl(0.006, 0.006, 0.6, 4), mat(PALETTE.ink), 0, 0.55, 0);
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
  const g = new THREE.Group();
  part(g, box(1.1, 0.7, 0.5), mat(PALETTE.darkWood), 0, 0.35, 0);
  part(g, box(1.05, 0.6, 0.45), mat("#5ec2d6", { opacity: 0.55, emissive: "#2fa7c2" }), 0, 1.0, 0);
  const fish = new THREE.Group();
  for (let i = 0; i < 4; i++) part(fish, sphere(0.05, 6), mat(i % 2 ? "#ff9f43" : "#f2c14e"), -0.3 + i * 0.2, 0.9 + (i % 2) * 0.15, 0).scale.set(1.6, 1, 0.7);
  g.add(fish);
  g.userData.fish = keepLive(fish);
  return g;
}

function chandelier(): THREE.Group {
  const g = new THREE.Group();
  part(g, cyl(0.01, 0.01, 0.6, 4), mat(PALETTE.ink), 0, 0.3, 0);
  part(g, cyl(0.35, 0.2, 0.08, 10), mat("#d2a64a", { rough: 0.3 }), 0, 0, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    part(g, sphere(0.05, 6), mat("#fff2c2", { emissive: "#ffcf6b" }), Math.cos(a) * 0.33, 0.08, Math.sin(a) * 0.33);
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
        part(g, sphere(0.045, 5), mat(["#ffd36b", "#ff9f6b", "#9fe3dc", "#f6a7c1"][i % 4] ?? "#ffd36b", { emissive: "#ffcf6b" }), 0.05, 1.95 + Math.sin(i * 1.3) * 0.06, z);
      }
      return g;
    }
    case "mural": {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshBasicMaterial({ map: muralTexture(), toneMapped: false }));
      m.rotation.y = Math.PI / 2;
      m.position.y = 1.25;
      g.add(m);
      return g;
    }
    case "aircon": {
      part(g, box(0.25, 0.32, 0.95), mat(PALETTE.white), 0, 1.9, 0);
      part(g, box(0.02, 0.04, 0.8), mat(PALETTE.darkSteel), 0.13, 1.8, 0);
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
