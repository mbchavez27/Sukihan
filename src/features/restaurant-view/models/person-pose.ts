import type * as THREE from "three";
import { REST, type Rig } from "./people";

export type Pose = "idle" | "walk" | "carry" | "sit" | "eat" | "cook" | "mop";

/** How far the body rises when sitting, so the legs rest on the seat. */
const SEAT_LIFT = 0.075;

/**
 * Puts someone in a pose at time `t` (seconds). Every joint is set every time, so poses never leak into each other,
 * whoever is being drawn next. Pure looks: positions on the floor belong to the walkers.
 */
export function pose(person: THREE.Object3D, kind: Pose, t: number): void {
  const rig = person.userData.rig as Rig | undefined;
  if (!rig) return;
  const { body, head, armL, armR, legL, legR } = rig;
  let lift = 0, lean = 0, nod = 0, turn = 0, bob = 0;
  let left = 0, right = 0, spread = 0.13, stepL = 0, stepR = 0;
  switch (kind) {
    case "idle":
      left = Math.sin(t * 1.6) * 0.05;
      right = -left;
      turn = Math.sin(t * 0.7) * 0.22;
      bob = Math.sin(t * 1.6) * 0.004;
      break;
    case "walk": case "carry": {
      const swing = Math.sin(t * 10);
      stepL = swing * 0.62;
      stepR = -stepL;
      left = -swing * 0.5;
      right = swing * 0.5;
      lean = 0.05;
      bob = Math.abs(Math.cos(t * 10)) * 0.012;
      // Both hands under the tray.
      if (kind === "carry") { left = right = -1.25; spread = -0.1; lean = 0; }
      break;
    }
    case "sit": case "eat":
      lift = SEAT_LIFT;
      stepL = stepR = -Math.PI / 2 + 0.06;
      spread = 0.06;
      left = right = -0.75;
      turn = Math.sin(t * 0.8) * 0.25;
      if (kind === "eat") {
        // Spoon to mouth and back, with a little nod.
        const bite = Math.max(0, Math.sin(t * 3.2));
        right = -0.85 - bite * 0.95;
        lean = 0.07;
        nod = 0.12 + bite * 0.1;
        turn *= 0.3;
      }
      break;
    case "cook":
      left = -0.95;
      right = -1.05 + Math.sin(t * 6) * 0.16;
      spread = 0.05 + Math.cos(t * 6) * 0.1;
      nod = 0.18;
      break;
    case "mop":
      left = right = -0.95 + Math.sin(t * 5) * 0.12;
      spread = -0.12;
      nod = 0.12;
      break;
  }
  body.position.y = lift + bob;
  body.rotation.x = lean;
  head.position.y = REST.head[1] + bob;
  head.rotation.set(nod, turn, 0);
  armL.rotation.set(left, 0, -spread);
  armR.rotation.set(right, 0, spread);
  legL.rotation.x = stepL;
  legR.rotation.x = stepR;
}
