import * as THREE from "three";
import { CITIES, ISLAND_OUTLINES, LANDMARKS, getCity } from "@/features/game-data";
import { between, seededRng } from "@/lib/rng";
import { LAND_HEIGHT, isLand, roadNetwork, toWorld } from "../domain/geo";

const flat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, ...extra });

/** Real islands, extruded, with grass tops and sandy edges. */
export function createIslands(): THREE.Group {
  const group = new THREE.Group();
  const top = flat("#93c46a"), side = flat("#f0dcaa");
  for (const ring of ISLAND_OUTLINES) {
    const shape = new THREE.Shape(ring.map(([lon, lat]) => { const w = toWorld(lon, lat); return new THREE.Vector2(w.x, -w.z); }));
    const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: LAND_HEIGHT, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.12, bevelSegments: 1 }), [top, side]);
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    group.add(mesh);
  }
  return group;
}

/** Mountain ranges, volcanoes (Mayon, Apo, Kanlaon, Pinatubo) and lakes (Laguna de Bay, Taal, Lanao). */
export function createLandmarks(): THREE.Group {
  const g = new THREE.Group();
  const rng = seededRng(11);
  const rock = [flat("#7fa45a"), flat("#6e9150"), flat("#8aa865")];
  for (let l of LANDMARKS) {
    const { x, z } = toWorld(l.lon, l.lat);
    if (l.kind === "lake") {
      const lake = new THREE.Mesh(new THREE.CircleGeometry(l.size * 10, 24), new THREE.MeshStandardMaterial({ color: "#4fb3c9", roughness: 0.3 }));
      lake.rotation.x = -Math.PI / 2;
      lake.scale.set(l.stretch ?? 1, 1, 1);
      lake.position.set(x, LAND_HEIGHT + 0.03, z);
      g.add(lake);
      if (l.name === "Taal Lake") {
        const isle = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.35, 7), flat("#8a7a62"));
        isle.position.set(x, LAND_HEIGHT + 0.2, z + 0.1);
        g.add(isle);
      }
      continue;
    }
    if (l.kind === "volcano") {
      l = { ...l, size: l.size * 0.7 };
      const slender = l.name === "Mayon Volcano";
      const cone = new THREE.Mesh(new THREE.ConeGeometry(slender ? l.size * 0.75 : l.size * 1.1, l.size * 1.3, 12), flat(slender ? "#8c8a7a" : "#7f8f63"));
      cone.position.set(x, LAND_HEIGHT + l.size * 0.65, z);
      cone.castShadow = true;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(slender ? l.size * 0.2 : l.size * 0.3, l.size * 0.3, 12), flat("#5e554a"));
      cap.position.set(x, LAND_HEIGHT + l.size * 1.17, z);
      g.add(cone, cap);
      if (slender) {
        const smoke = new THREE.Mesh(new THREE.SphereGeometry(0.25, 6, 5), new THREE.MeshStandardMaterial({ color: "#ffffff", transparent: true, opacity: 0.7 }));
        smoke.position.set(x + 0.2, LAND_HEIGHT + l.size * 1.45, z);
        smoke.name = "mayon-smoke";
        g.add(smoke);
      }
      continue;
    }
    for (let k = 0; k < 4; k++) {
      const h = l.size * between(rng, 0.6, 1.1);
      const px = x + between(rng, -0.6, 0.6), pz = z + between(rng, -0.6, 0.6);
      const peak = new THREE.Mesh(new THREE.ConeGeometry(h * 0.9, h, 7), rock[k % rock.length]);
      peak.position.set(px, LAND_HEIGHT + h / 2, pz);
      peak.rotation.y = rng() * 3;
      peak.castShadow = true;
      g.add(peak);
    }
  }
  return g;
}

/** Highways between nearby cities on the same island. */
export function createRoads(): THREE.Group {
  const g = new THREE.Group();
  const asphalt = flat("#d9cfb4");
  for (const [a, b] of roadNetwork()) {
    const p = toWorld(getCity(a).lon, getCity(a).lat), q = toWorld(getCity(b).lon, getCity(b).lat);
    const len = Math.hypot(q.x - p.x, q.z - p.z);
    const road = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, len), asphalt);
    road.position.set((p.x + q.x) / 2, LAND_HEIGHT + 0.02, (p.z + q.z) / 2);
    road.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
    road.receiveShadow = true;
    g.add(road);
  }
  return g;
}

/** Bounds of the whole archipelago in degrees. */
const BOUNDS = { minLon: 116.9, maxLon: 126.7, minLat: 4.9, maxLat: 19.3 };

/** Rice paddies around towns and coconut palms across the islands, drawn as instances. */
export function createCountryside(): THREE.Group {
  const g = new THREE.Group();
  const rng = seededRng(21);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();

  const fields: Array<{ x: number; z: number; r: number }> = [];
  for (const city of CITIES) {
    const n = 10 + Math.round(Math.sqrt(city.population) * 0.5);
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2, d = between(rng, 0.12, 0.3);
      const lon = city.lon + Math.cos(a) * d, lat = city.lat + Math.sin(a) * d;
      if (isLand(lon, lat)) { const w = toWorld(lon, lat); fields.push({ ...w, r: rng() }); }
    }
  }
  const paddy = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.02, 0.4), flat("#ffffff"), fields.length);
  fields.forEach((f, i) => {
    paddy.setMatrixAt(i, m.compose(p.set(f.x, LAND_HEIGHT + 0.015, f.z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), f.r * 3), s.set(1, 1, 1)));
    paddy.setColorAt(i, c.set(["#b6d96b", "#a3cf5e", "#d9cf6b", "#c5e07f"][Math.floor(f.r * 4)] ?? "#b6d96b"));
  });
  paddy.receiveShadow = true;

  const palms: Array<{ x: number; z: number; h: number }> = [];
  for (let tries = 0; palms.length < 1400 && tries < 20000; tries++) {
    const lon = between(rng, BOUNDS.minLon, BOUNDS.maxLon), lat = between(rng, BOUNDS.minLat, BOUNDS.maxLat);
    if (!isLand(lon, lat)) continue;
    if (CITIES.some((ct) => Math.hypot(ct.lon - lon, ct.lat - lat) < 0.1)) continue;
    palms.push({ ...toWorld(lon, lat), h: between(rng, 0.7, 1.2) });
  }
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.03, 0.45, 4), flat("#8a6142"), palms.length);
  const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 0), flat("#ffffff"), palms.length);
  palms.forEach((t, i) => {
    trunk.setMatrixAt(i, m.compose(p.set(t.x, LAND_HEIGHT + 0.22 * t.h, t.z), q.identity(), s.set(t.h, t.h, t.h)));
    crown.setMatrixAt(i, m.compose(p.set(t.x, LAND_HEIGHT + 0.47 * t.h, t.z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t.h * 7), s.set(t.h * 1.2, t.h * 0.6, t.h * 1.2)));
    crown.setColorAt(i, c.set(i % 7 === 0 ? "#86c15e" : i % 3 ? "#5fa24a" : "#4e9343"));
  });
  trunk.castShadow = crown.castShadow = true;
  g.add(paddy, trunk, crown);
  return g;
}

/** Each city as a cluster of low-poly buildings, denser and taller for bigger populations. */
export function createCities(): THREE.Group {
  const g = new THREE.Group();
  const rng = seededRng(31);
  const spots: Array<{ x: number; z: number; w: number; h: number; tower: boolean; color: string; roof: string }> = [];
  const walls = ["#fbf3e2", "#f6e7c4", "#e9dcc0", "#f3d9c8", "#dfe8ea", "#f2e2a8"];
  const roofs = ["#d9533f", "#c96a3a", "#5aa9d6", "#7a8f9c", "#b5562a", "#3e8c7a"];
  for (const city of CITIES) {
    const n = 22 + Math.round(Math.sqrt(city.population) * 1.6);
    const radius = 0.12 + Math.sqrt(city.population) / 280;
    const towers = city.wealth >= 1.15 ? Math.round(n * 0.25) : city.population > 900 ? Math.round(n * 0.12) : 0;
    for (let i = 0, placed = 0; placed < n && i < n * 6; i++) {
      const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * radius;
      const lon = city.lon + Math.cos(a) * d, lat = city.lat + Math.sin(a) * d * 0.9;
      if (!isLand(lon, lat)) continue;
      const tower = placed < towers;
      const w = tower ? between(rng, 0.24, 0.36) : between(rng, 0.18, 0.3);
      const centre = 1 - d / radius;
      spots.push({ ...toWorld(lon, lat), w, h: tower ? between(rng, 0.9, 2.0) * (0.6 + centre) : between(rng, 0.14, 0.3), tower, color: walls[Math.floor(rng() * walls.length)] ?? "#fbf3e2", roof: roofs[Math.floor(rng() * roofs.length)] ?? "#d9533f" });
      placed++;
    }
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), flat("#ffffff"), spots.length);
  const houses = spots.filter((x) => !x.tower);
  const roof = new THREE.InstancedMesh(new THREE.ConeGeometry(0.75, 0.6, 4), flat("#ffffff"), houses.length);
  spots.forEach((b, i) => {
    const rot = q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (b.x * 13 + b.z * 7) % 3);
    body.setMatrixAt(i, m.compose(p.set(b.x, LAND_HEIGHT + b.h / 2, b.z), rot, s.set(b.w, b.h, b.w)));
    body.setColorAt(i, c.set(b.tower ? (i % 3 ? "#cfe3ea" : "#e8edf0") : b.color));
  });
  houses.forEach((b, i) => {
    roof.setMatrixAt(i, m.compose(p.set(b.x, LAND_HEIGHT + b.h + b.w * 0.25, b.z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4 + ((b.x * 13 + b.z * 7) % 3)), s.set(b.w, b.w * 0.8, b.w)));
    roof.setColorAt(i, c.set(b.roof));
  });
  body.castShadow = roof.castShadow = true;
  body.receiveShadow = true;
  g.add(body, roof);
  return g;
}

/** A few soft clouds that drift across the sea. */
export function createClouds(): THREE.Group {
  const g = new THREE.Group();
  const rng = seededRng(41);
  const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", flatShading: true, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 10; i++) {
    const cloud = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(between(rng, 0.8, 1.5), 0), mat);
      puff.position.set(k * 1.1 - 1.6, rng() * 0.4, between(rng, -0.4, 0.4));
      cloud.add(puff);
    }
    cloud.position.set(between(rng, -60, 60), between(rng, 9, 13), between(rng, -70, 70));
    cloud.userData.speed = between(rng, 0.4, 0.9);
    g.add(cloud);
  }
  return g;
}
