import * as THREE from "three";
import { ROAD_OFFSET, ROAD_WIDTH, type Layout } from "../domain/layout";
import { createBackBuilding, createJeepney, createLamp, createProp, createShophouse, createTree } from "../models/carinderia";
import { atDistance, bake, box, cyl, detail, mat, part, slab } from "../models/kit";
import { createPerson } from "../models/people";
import { pose } from "../models/person-pose";

interface Mover { readonly obj: THREE.Object3D; readonly speed: number; readonly dir: 1 | -1 }

const SPAN = 28;

/**
 * The barangay around your place: shophouses on both sides, apartments with water tanks behind,
 * power lines, mango trees, street lamps that come on at dusk, and jeepneys, tricycles and people going by.
 * Purely for life on screen.
 */
export class Street {
  readonly group = new THREE.Group();
  private movers: Mover[] = [];
  private bulbs: THREE.Mesh[] = [];
  private clock = 0;

  /** Buildings, trees, poles and sidewalks: baked into one mesh, since none of it moves. */
  private statics = new THREE.Group();
  /** The skyline, poles and road paint. Their shadows would fall out of sight, so they don't cast any. */
  private backdrop = new THREE.Group();

  /** Everything out here is seen from further away, so it gets by with fewer segments. */
  build(l: Layout): void { atDistance(() => this.lay(l)); }

  private lay(l: Layout): void {
    this.group.traverse((o) => {
      if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
      else if (o instanceof THREE.Mesh && o.userData.baked) o.geometry.dispose();
      else if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshBasicMaterial && o.material.map) { o.material.map.dispose(); o.material.dispose(); }
    });
    this.group.clear();
    this.statics = new THREE.Group();
    this.backdrop = new THREE.Group();
    this.group.add(this.statics, this.backdrop);
    this.movers = [];
    this.bulbs = [];
    const front = l.depth / 2, back = -l.depth / 2, roadZ = front + ROAD_OFFSET;

    // Sidewalk from the shop fronts to the curb, both sides of the road.
    for (const [z0, z1] of [[front + 0.02, roadZ - ROAD_WIDTH / 2], [roadZ + ROAD_WIDTH / 2, roadZ + ROAD_WIDTH / 2 + 1.6]] as const) {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(2 * SPAN + 10, 0.12, z1 - z0), mat("#d9d2c2"));
      // A hair below your floor, so the two never flicker where they overlap.
      walk.position.set(0, -0.072, (z0 + z1) / 2);
      walk.receiveShadow = true;
      this.statics.add(walk);
      const curb = new THREE.Mesh(new THREE.BoxGeometry(2 * SPAN + 10, 0.14, 0.12), mat("#b9b2a2"));
      curb.position.set(0, -0.05, z0 === front + 0.02 ? z1 - 0.06 : z0 + 0.06);
      this.statics.add(curb);
    }
    // Lane dashes and joints between the paving slabs.
    for (let x = -SPAN; x <= SPAN; x += 2.4) part(this.backdrop, slab(1.1, 0.012, 0.09), mat("#e9e2c8"), x, -0.092, roadZ).castShadow = false;
    detail(() => {
      const z0 = front + 0.4, z1 = roadZ - ROAD_WIDTH / 2 - 0.12;
      for (let x = -14; x <= 14; x += 1.4) part(this.backdrop, slab(0.025, 0.004, z1 - z0), mat("#c4bcaa"), x, -0.011, (z0 + z1) / 2).castShadow = false;
    });
    // Shophouses on both sides, fronts lined up with yours.
    for (const side of [-1, 1] as const) {
      for (let i = 0; i < 3; i++) {
        const w = 3.6 + ((i + (side > 0 ? 1 : 0)) % 2) * 0.6;
        const x = side * (l.width / 2 + 2.6 + i * 4.4 + w / 2);
        const shop = createShophouse(i * 2 + (side > 0 ? 1 : 0), w);
        shop.position.set(x, 0, front - 0.3);
        this.statics.add(shop);
      }
    }
    // Taller buildings behind, and power lines strung between poles.
    for (let i = -4; i <= 4; i++) {
      const b = createBackBuilding(i + 4, 5.2);
      b.position.set(i * 5.6, 0, back - 4.5 - (Math.abs(i) % 2) * 0.8);
      this.backdrop.add(b);
    }
    const poleZ = back - 1.6, poles: THREE.Vector3[] = [];
    for (let x = -SPAN; x <= SPAN; x += 7) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.4, 6), mat("#6b5a48"));
      pole.position.set(x, 2.7, poleZ);
      this.backdrop.add(pole);
      // Cross-arms, insulators, and a transformer on every third pole.
      for (const y of [5.1, 4.72]) part(this.backdrop, box(0.1, 0.09, 0.9), mat("#6b5a48"), x, y, poleZ);
      detail(() => { for (const dz of [-0.36, 0.36]) part(this.backdrop, cyl(0.035, 0.045, 0.12, 6), mat("#e8eef0"), x, 5.2, poleZ + dz); });
      if (Math.round((x + SPAN) / 7) % 3 === 1) part(this.backdrop, cyl(0.2, 0.2, 0.55, 9), mat("#9aa0a5"), x + 0.27, 4.3, poleZ);
      poles.push(new THREE.Vector3(x, 5.1, poleZ));
    }
    const wire: number[] = [];
    for (let k = 0; k < poles.length - 1; k++) for (const dy of [0, -0.25, -0.5]) {
      const a = poles[k], b = poles[k + 1];
      if (!a || !b) continue;
      for (let s = 0; s < 8; s++) {
        const t0 = s / 8, t1 = (s + 1) / 8;
        const sag = (t: number) => -Math.sin(t * Math.PI) * 0.45;
        wire.push(a.x + (b.x - a.x) * t0, a.y + dy + sag(t0), poleZ, a.x + (b.x - a.x) * t1, a.y + dy + sag(t1), poleZ);
      }
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute("position", new THREE.Float32BufferAttribute(wire, 3));
    this.group.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: "#2b2622" })));

    // Trees and lamps beside the place (not in front, so they never hide your restaurant).
    for (const side of [-1, 1] as const) {
      const tree = createTree(side + 3);
      tree.position.set(side * (l.width / 2 + 1.3), 0, back + 0.8);
      this.statics.add(tree);
      for (const dx of [3.2, 12]) {
        const lamp = createLamp();
        lamp.position.set(side * (l.width / 2 + dx), 0, roadZ - ROAD_WIDTH / 2 - 0.25);
        lamp.rotation.y = Math.PI / 2;
        this.statics.add(lamp);
        const bulb = lamp.userData.bulb as THREE.Mesh | undefined;
        if (bulb) this.bulbs.push(bulb);
      }
    }

    bake(this.statics);
    bake(this.backdrop);
    for (const m of this.backdrop.children) m.castShadow = false;
    // Traffic: jeepneys and tricycles in both lanes.
    for (let i = 0; i < 5; i++) {
      const dir: 1 | -1 = i % 2 ? -1 : 1;
      const v = i % 3 === 2 ? createProp("tricycle") : createJeepney(i);
      v.position.set(-SPAN + ((i * 13) % (2 * SPAN)), 0, roadZ + (dir > 0 ? -0.75 : 0.75));
      // Jeepneys and tricycles are both modelled nose-first along +x, so they only need flipping for the other lane.
      v.rotation.y = dir > 0 ? 0 : Math.PI;
      bake(v);
      this.group.add(v);
      this.movers.push({ obj: v, speed: 3.5 + (i % 3), dir });
    }
    // People walking by on the far sidewalk.
    for (let i = 0; i < 7; i++) {
      const p = createPerson("diner", 500 + i);
      const dir: 1 | -1 = i % 2 ? -1 : 1;
      // On the far sidewalk, so they never walk through your line.
      p.position.set(-SPAN + i * 8, 0, roadZ + ROAD_WIDTH / 2 + 0.45 + (i % 2) * 0.6);
      p.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      this.group.add(p);
      this.movers.push({ obj: p, speed: 0.9 + (i % 3) * 0.2, dir });
    }
  }

  /** `evening` is 0 by day and 1 at closing; lamps come on as it gets dark. */
  update(dt: number, evening: number): void {
    this.clock += dt;
    for (const m of this.movers) {
      m.obj.position.x += m.speed * m.dir * dt;
      if (m.obj.position.x > SPAN) m.obj.position.x = -SPAN;
      if (m.obj.position.x < -SPAN) m.obj.position.x = SPAN;
      if (m.speed < 2) pose(m.obj, "walk", this.clock * m.speed * 0.75 + m.obj.id);
    }
    const on = evening > 0.25;
    for (const b of this.bulbs) (b.material as THREE.MeshStandardMaterial).emissive.set(on ? "#ffd36b" : "#000000");
  }
}
