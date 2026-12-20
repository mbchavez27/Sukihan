import * as THREE from "three";
import type { DishId } from "@/features/game-data";
import { foodCanvas } from "@/features/food-art";

const textures = new Map<DishId, THREE.CanvasTexture>();

/** The dish's pixel sprite as a crisp (nearest-filtered) texture, shared by every plate. */
export function foodTexture(id: DishId): THREE.CanvasTexture {
  const cached = textures.get(id);
  if (cached) return cached;
  const t = new THREE.CanvasTexture(foodCanvas(id));
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  textures.set(id, t);
  return t;
}

/** Puts a dish on a plate made by `createTable`. */
export function setPlateFood(plate: THREE.Object3D | undefined, id: DishId): void {
  const food = plate?.userData.food as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | undefined;
  if (!food) return;
  food.material.map = foodTexture(id);
  food.material.needsUpdate = true;
}
