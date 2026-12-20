import * as THREE from "three";

export interface Stop {
  readonly at: THREE.Vector3;
  /** Seconds to stay once there. */
  readonly dwell?: number;
  /** Show the tray or plate while walking to this stop. */
  readonly carry?: boolean;
}

const SPEED = 2.6;

/**
 * Moves one staff member through a list of stops and back home, so the room looks like people are doing their jobs.
 * Pure animation: the rules don't depend on it.
 */
export class Walker {
  private stops: Stop[] = [];
  private dwell = 0;
  private clock = Math.random() * 10;

  constructor(readonly person: THREE.Group, public home: THREE.Vector3, private readonly onCarry: (on: boolean) => void = () => {}) {
    person.position.copy(home);
  }

  get busy(): boolean { return this.stops.length > 0; }
  get queued(): number { return this.stops.length; }

  /** Adds a trip; the walker comes back home after the last stop. */
  go(stops: ReadonlyArray<Stop>): void {
    this.stops.push(...stops, { at: this.home.clone(), dwell: 0 });
  }

  update(dt: number): void {
    this.clock += dt;
    const next = this.stops[0];
    const p = this.person.position;
    if (!next) { this.onCarry(false); p.y = 0; return; }
    this.onCarry(!!next.carry);
    if (this.dwell > 0) {
      this.dwell -= dt;
      if (this.dwell <= 0) this.stops.shift();
      return;
    }
    const dx = next.at.x - p.x, dz = next.at.z - p.z, dist = Math.hypot(dx, dz), step = SPEED * dt;
    if (dist <= step) {
      p.set(next.at.x, 0, next.at.z);
      if ((next.dwell ?? 0) > 0) this.dwell = next.dwell ?? 0; else this.stops.shift();
      return;
    }
    p.x += (dx / dist) * step;
    p.z += (dz / dist) * step;
    p.y = Math.abs(Math.sin(this.clock * 14)) * 0.05;
    this.person.rotation.y = Math.atan2(dx, dz);
  }
}
