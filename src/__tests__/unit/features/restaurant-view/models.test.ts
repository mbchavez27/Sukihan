import { afterEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import { DISHES } from "@/features/game-data";
import { createDish } from "@/features/restaurant-view/models/dishes";
import { createPlate, setPlateFood } from "@/features/restaurant-view/models/food";
import { createPlant, createTable } from "@/features/restaurant-view/models/furniture";
import { bake, setModelQuality } from "@/features/restaurant-view/models/kit";
import { createStation } from "@/features/restaurant-view/models/kitchen";
import { GUEST_LOOKS, createPerson, refreshPerson, type Role } from "@/features/restaurant-view/models/people";
import { pose, type Pose } from "@/features/restaurant-view/models/person-pose";
import { seatsFor } from "@/features/restaurant-view/domain/layout";
import { QUALITY_LEVELS } from "@/lib/graphics-settings";

function meshes(root: THREE.Object3D): THREE.Mesh[] {
  const list: THREE.Mesh[] = [];
  root.traverse((o) => { if (o instanceof THREE.Mesh) list.push(o); });
  return list;
}
const triangles = (root: THREE.Object3D): number =>
  meshes(root).reduce((n, m) => n + (m.geometry.index?.count ?? m.geometry.attributes.position?.count ?? 0) / 3, 0);

const table = (kind: "plastic" | "wood" | "booth") => { const t = { x: 0, z: 0 }; const { group } = createTable(kind, t, seatsFor(kind, [t]), 0); bake(group); return group; };
const ROLES: ReadonlyArray<Role> = ["owner", "cook", "chef", "server", "cleaner", "inspector", "guard", "ate", "manang", "receptionist", "maitre", "diner"];

afterEach(() => setModelQuality("high"));

describe("people", () => {
  it.each(ROLES)("draws a %s in one call, plus a mop for cleaners", (role) => {
    expect(meshes(createPerson(role, 3))).toHaveLength(role === "cleaner" ? 2 : 1);
  });

  it("shares geometry between guests with the same look", () => {
    const body = (seed: number) => meshes(createPerson("diner", seed))[0]?.geometry;
    expect(body(2)).toBe(body(2 + GUEST_LOOKS));
    expect(body(2)).not.toBe(body(3));
  });

  it("keeps a person's joints when the quality changes", () => {
    const person = createPerson("diner", 1), rig = person.userData.rig as unknown, before = triangles(person);
    setModelQuality("low");
    refreshPerson(person);
    expect(person.userData.rig).toBe(rig);
    expect(triangles(person)).toBeLessThan(before);
  });

  it("never leaves part of one pose behind in the next", () => {
    const joints = (p: THREE.Object3D) => Object.values(p.userData.rig as Record<string, THREE.Object3D>).flatMap((j) => [...j.position.toArray(), j.rotation.x, j.rotation.y, j.rotation.z]);
    for (const kind of ["idle", "walk", "carry", "sit", "eat", "cook", "mop"] satisfies Pose[]) {
      const used = createPerson("diner", 1), fresh = createPerson("diner", 1);
      pose(used, "eat", 2.3);
      pose(used, kind, 1);
      pose(fresh, kind, 1);
      expect(joints(used)).toEqual(joints(fresh));
    }
  });
});

describe("dishes", () => {
  it.each(DISHES.map((d) => d.id))("serves %s as one solid model that fits its plate", (id) => {
    const plate = createPlate();
    setPlateFood(plate, id);
    expect(triangles(plate)).toBe(meshes(createDish(id)).reduce((n, m) => n + (m.geometry.index?.count ?? m.geometry.attributes.position?.count ?? 0) / 3, 0));
    plate.geometry.computeBoundingBox();
    const size = plate.geometry.boundingBox?.getSize(new THREE.Vector3());
    expect(Math.max(size?.x ?? 9, size?.z ?? 9)).toBeLessThan(0.32);
    expect(plate.geometry.boundingBox?.min.y).toBeGreaterThan(-0.01);
  });
});

describe("quality", () => {
  it("adds triangles with each level", () => {
    const cost = QUALITY_LEVELS.map((level) => { setModelQuality(level); return [createPerson("diner", 4), table("plastic"), table("booth"), createStation(0), createPlant()].map(triangles); });
    const [low = [], medium = [], high = []] = cost;
    low.forEach((n, i) => { expect(n).toBeLessThan(medium[i] ?? 0); expect(medium[i]).toBeLessThan(high[i] ?? 0); });
  });

  it("bakes a table into one mesh per finish, with plates kept apart", () => {
    const g = table("booth");
    expect(meshes(g).filter((m) => m.userData.baked).length).toBeLessThanOrEqual(2);
    expect(meshes(g).filter((m) => !m.userData.baked)).toHaveLength(4);
  });
});
