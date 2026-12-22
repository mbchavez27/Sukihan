import * as THREE from "three";
import type { DishId } from "@/features/game-data";
import { createDish } from "./dishes";
import { bakedMaterial, mergeModel, whenQualityChanges } from "./kit";

const EMPTY = new THREE.BufferGeometry();
let dishes = new Map<DishId, THREE.BufferGeometry>();
whenQualityChanges(() => { for (const g of dishes.values()) g.dispose(); dishes = new Map(); });

/** The dish as one merged geometry, shared by every plate it's served on. */
function dishGeometry(id: DishId): THREE.BufferGeometry {
  const known = dishes.get(id);
  if (known) return known;
  const geometry = mergeModel(createDish(id));
  dishes.set(id, geometry);
  return geometry;
}

/** A place on the table for a dish: nothing until `setPlateFood`. */
export function createPlate(): THREE.Mesh {
  const plate = new THREE.Mesh(EMPTY, bakedMaterial());
  // Too small to throw a shadow anyone would miss.
  plate.receiveShadow = true;
  return plate;
}

/** Serves a dish on a plate made by `createTable`. */
export function setPlateFood(plate: THREE.Object3D | undefined, id: DishId): void {
  if (plate instanceof THREE.Mesh) plate.geometry = dishGeometry(id);
}
