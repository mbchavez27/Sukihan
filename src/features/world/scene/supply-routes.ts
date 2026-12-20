import * as THREE from "three";
import type { CityId } from "@/features/game-data";
import type { WorldView } from "../domain/world-view";

interface Route { readonly curve: THREE.QuadraticBezierCurve3; readonly trucks: THREE.Mesh[] }

/** Dashed-looking coral arcs from the home city to every city you operate in, with shipments riding them. */
export class SupplyRoutes {
  readonly group = new THREE.Group();
  private key = "";
  private routes: Route[] = [];
  private readonly tubeMaterial = new THREE.MeshBasicMaterial({ color: "#e2704f", transparent: true, opacity: 0.7, depthWrite: false });
  private readonly truckMaterial = new THREE.MeshStandardMaterial({ color: "#fbf3e2", flatShading: true });

  sync(view: WorldView, positionOf: (id: CityId) => THREE.Vector3 | undefined): void {
    const targets = view.cities.filter((c) => c.formats.length && c.id !== view.home).map((c) => c.id);
    const key = `${view.home}:${targets.join(",")}`;
    if (key === this.key) return;
    this.key = key;
    this.group.clear();
    this.routes = [];
    const start = positionOf(view.home);
    if (!start) return;
    for (const id of targets) {
      const end = positionOf(id);
      if (!end) continue;
      const mid = start.clone().lerp(end, 0.5);
      mid.y += 1.5 + start.distanceTo(end) * 0.22;
      const curve = new THREE.QuadraticBezierCurve3(start.clone().setY(start.y + 0.3), mid, end.clone().setY(end.y + 0.3));
      this.group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.07, 5), this.tubeMaterial));
      const trucks = [0, 1].map(() => new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.28), this.truckMaterial));
      trucks.forEach((t) => this.group.add(t));
      this.routes.push({ curve, trucks });
    }
  }

  frame(time: number): void {
    this.routes.forEach((r, i) => {
      r.trucks.forEach((truck, k) => {
        const t = (time * 0.12 + k * 0.5 + i * 0.13) % 1;
        truck.position.copy(r.curve.getPoint(t));
      });
    });
  }
}
