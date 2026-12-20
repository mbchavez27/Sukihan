import * as THREE from "three";
import { ISLAND_OUTLINES } from "@/features/game-data";
import { LAND_HEIGHT, toPlane } from "./projection";

function outlineShape(ring: ReadonlyArray<readonly [number, number]>, grow = 0): THREE.Shape {
  const pts = ring.map(toPlane);
  const cx = pts.reduce((a, p) => a + p.x, 0) / pts.length, cy = pts.reduce((a, p) => a + p.y, 0) / pts.length;
  const shape = new THREE.Shape();
  pts.forEach((p, i) => {
    const dx = p.x - cx, dy = p.y - cy, len = Math.hypot(dx, dy) || 1;
    const x = p.x + (dx / len) * grow, y = p.y + (dy / len) * grow;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  });
  shape.closePath();
  return shape;
}

/** Extruded low-poly islands with sandy sides and a soft shallow-water rim. */
export function createIslands(): THREE.Group {
  const group = new THREE.Group();
  const top = new THREE.MeshStandardMaterial({ color: "#93c46a", flatShading: true, roughness: 0.95 });
  const side = new THREE.MeshStandardMaterial({ color: "#f0dcaa", flatShading: true, roughness: 1 });
  const shallow = new THREE.MeshBasicMaterial({ color: "#c9f3ea", transparent: true, opacity: 0.45, depthWrite: false });

  for (const ring of ISLAND_OUTLINES) {
    const geometry = new THREE.ExtrudeGeometry(outlineShape(ring), {
      depth: LAND_HEIGHT, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.35, bevelSegments: 2,
    });
    const land = new THREE.Mesh(geometry, [top, side]);
    land.rotation.x = -Math.PI / 2;
    land.castShadow = true;
    land.receiveShadow = true;
    group.add(land);

    const rim = new THREE.Mesh(new THREE.ShapeGeometry(outlineShape(ring, 1.6)), shallow);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.02;
    group.add(rim);
  }
  return group;
}
