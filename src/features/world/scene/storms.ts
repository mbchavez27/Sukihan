import * as THREE from "three";
import type { IslandGroup } from "@/features/game-data";
import { toWorld } from "./projection";

const CENTERS: Readonly<Record<IslandGroup, readonly [number, number]>> = { Luzon: [121.4, 15.6], Visayas: [123.8, 10.9], Mindanao: [125.0, 7.7] };

function spiralTexture(): THREE.CanvasTexture {
  const size = 256, canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.translate(size / 2, size / 2);
    for (let arm = 0; arm < 3; arm++) {
      ctx.beginPath();
      for (let t = 0; t < 1; t += 0.01) {
        const a = arm * ((Math.PI * 2) / 3) + t * Math.PI * 3, r = 10 + t * 115;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 16;
      ctx.lineCap = "round";
      ctx.stroke();
    }
  }
  return new THREE.CanvasTexture(canvas);
}

/** A rotating cloud spiral over each island group a typhoon is hitting. */
export class Storms {
  readonly group = new THREE.Group();
  private readonly discs = new Map<IslandGroup, THREE.Mesh>();

  constructor() {
    const material = new THREE.MeshBasicMaterial({ map: spiralTexture(), transparent: true, opacity: 0.75, depthWrite: false });
    for (const [group, [lon, lat]] of Object.entries(CENTERS) as Array<[IslandGroup, readonly [number, number]]>) {
      const disc = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), material);
      const { x, z } = toWorld(lon, lat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(x, 7, z);
      disc.visible = false;
      this.discs.set(group, disc);
      this.group.add(disc);
    }
  }

  sync(groups: ReadonlyArray<IslandGroup>): void {
    for (const [g, disc] of this.discs) disc.visible = groups.includes(g);
  }

  frame(dt: number): void {
    for (const disc of this.discs.values()) if (disc.visible) disc.rotation.z += dt * 1.4;
  }
}
