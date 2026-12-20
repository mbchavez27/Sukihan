import * as THREE from "three";
import { PALETTE, box, cyl, mat, part, torus } from "./kit";
import { createPerson } from "./people";

/** Delivery scooter with a rider and a thermal box. Faces +x. */
export function createScooter(seed: number): THREE.Group {
  const g = new THREE.Group();
  const body = mat(seed % 2 ? "#5aa9d6" : "#7bb662");
  for (const x of [-0.45, 0.45]) {
    const wheel = part(g, torus(0.17, 0.06), mat(PALETTE.ink), x, 0.2, 0);
    wheel.rotation.y = Math.PI / 2;
  }
  part(g, box(0.9, 0.16, 0.3), body, 0, 0.36, 0);
  part(g, box(0.2, 0.5, 0.28), body, 0.42, 0.6, 0);
  part(g, cyl(0.02, 0.02, 0.5, 5), mat(PALETTE.darkSteel), 0.48, 0.95, 0).rotation.x = Math.PI / 2;
  part(g, box(0.42, 0.4, 0.42), mat(seed % 3 ? PALETTE.coral : "#f2c14e"), -0.4, 0.72, 0);
  const rider = createPerson("rider", seed);
  rider.position.set(-0.05, 0.12, 0);
  rider.rotation.y = Math.PI / 2;
  rider.scale.setScalar(0.9);
  g.add(rider);
  return g;
}
