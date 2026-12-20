import * as THREE from "three";
import { PALETTE, bake, box, cyl, keepLive, mat, part, sphere } from "./kit";

export type Role = "diner" | "owner" | "cook" | "chef" | "server" | "cleaner" | "inspector" | "guard" | HostRole;
/** Whoever greets guests, by kind of place: Ate at the stall, Manang at the carinderia, a receptionist, a maître d'. */
export type HostRole = "ate" | "manang" | "receptionist" | "maitre";

const SKIN = ["#f1c9a5", "#d9a27b", "#b97d56", "#8d5a3b", "#e8b892"] as const;
const SHIRTS = ["#5aa9d6", "#e2704f", "#f2c14e", "#7bb662", "#b48ad6", "#ef8fa6", "#4f7fb8", "#e6e1d3"] as const;
const HAIR = ["#2b2622", "#4a3426", "#1d1a18", "#6b4a2f"] as const;
const UNIFORM: Readonly<Record<Exclude<Role, "diner">, string>> = { owner: "#e2704f", cook: "#fbfbf7", chef: "#fbfbf7", server: "#2f5d78", cleaner: "#7bb662", inspector: "#c8a46a",
  guard: "#e8eef5", ate: "#ef8fa6", manang: "#f2c14e", receptionist: "#38a89a", maitre: "#26262b" };

const pickFrom = <T>(list: ReadonlyArray<T>, seed: number): T => list[Math.abs(Math.floor(seed)) % list.length] as T;

/**
 * A little low-poly person (about 1.1 m tall so they read well from above).
 * The returned group's `userData.head` is used for eating and chatting bobs.
 */
export function createPerson(role: Role, seed: number): THREE.Group {
  const g = new THREE.Group();
  const skin = mat(pickFrom(SKIN, seed * 7 + 1));
  const shirt = mat(role === "diner" ? pickFrom(SHIRTS, seed * 13 + 3) : UNIFORM[role]);
  const pants = mat(role === "diner" ? pickFrom(["#3b4a63", "#5b4b3a", "#2e2e33", "#6d7f9a"], seed * 5) : "#33353b");

  part(g, cyl(0.07, 0.07, 0.36, 6), pants, -0.07, 0.18, 0);
  part(g, cyl(0.07, 0.07, 0.36, 6), pants, 0.07, 0.18, 0);
  part(g, cyl(0.15, 0.18, 0.42, 8), shirt, 0, 0.57, 0);
  part(g, cyl(0.045, 0.045, 0.34, 5), shirt, -0.2, 0.6, 0).rotation.z = 0.15;
  part(g, cyl(0.045, 0.045, 0.34, 5), shirt, 0.2, 0.6, 0).rotation.z = -0.15;

  const head = new THREE.Group();
  head.position.y = 0.92;
  part(head, sphere(0.15, 9), skin);
  part(head, sphere(0.155, 8), mat(pickFrom(HAIR, seed * 3)), 0, 0.04, -0.025).scale.set(1, 0.75, 1);
  part(head, box(0.03, 0.03, 0.02), mat(PALETTE.ink), -0.055, 0.01, 0.14);
  part(head, box(0.03, 0.03, 0.02), mat(PALETTE.ink), 0.055, 0.01, 0.14);
  g.add(head);

  if (role === "owner") {
    // You: coral shirt, white apron and a yellow bandana.
    part(head, sphere(0.158, 8), mat("#f2c14e"), 0, 0.05, -0.01).scale.set(1, 0.6, 1);
    part(g, box(0.28, 0.34, 0.02), mat(PALETTE.white), 0, 0.5, 0.17);
  }
  if (role === "inspector") {
    // The secret inspector: trench coat, fedora, dark glasses and a notebook.
    part(g, cyl(0.2, 0.26, 0.55, 8), mat("#c8a46a"), 0, 0.5, 0);
    part(head, cyl(0.2, 0.2, 0.02, 12), mat("#3b3330"), 0, 0.1, 0);
    part(head, cyl(0.12, 0.13, 0.13, 10), mat("#3b3330"), 0, 0.17, 0);
    part(head, box(0.22, 0.05, 0.02), mat(PALETTE.ink), 0, 0.01, 0.15);
    part(g, box(0.12, 0.16, 0.03), mat(PALETTE.white), 0.22, 0.62, 0.12);
  }
  if (role === "chef") {
    part(head, cyl(0.12, 0.1, 0.26, 8), mat(PALETTE.white), 0, 0.22, 0);
    part(head, sphere(0.15, 7), mat(PALETTE.white), 0, 0.37, 0).scale.set(1, 0.6, 1);
    part(g, box(0.3, 0.4, 0.02), mat("#2b2622"), 0, 0.52, 0.17);
  }
  if (role === "cook") {
    part(head, cyl(0.12, 0.1, 0.16, 8), mat(PALETTE.white), 0, 0.17, 0);
    part(head, sphere(0.13, 7), mat(PALETTE.white), 0, 0.26, 0).scale.set(1, 0.6, 1);
    part(g, box(0.28, 0.32, 0.02), mat("#e9e4d8"), 0, 0.52, 0.17);
  }
  if (role === "server") part(g, box(0.3, 0.3, 0.02), mat(PALETTE.white), 0, 0.42, 0.18);
  if (role === "guard") {
    // Pinoy security guard: light-blue shirt, navy cap, badge, and a logbook.
    part(head, cyl(0.16, 0.16, 0.06, 10), mat("#1f2f4f"), 0, 0.11, 0);
    part(head, box(0.18, 0.02, 0.1), mat("#1f2f4f"), 0, 0.09, 0.14);
    part(g, box(0.06, 0.06, 0.02), mat("#c8a46a"), -0.08, 0.68, 0.17);
    part(g, box(0.36, 0.04, 0.2), mat("#1f2f4f"), 0, 0.36, 0);
    part(g, box(0.14, 0.18, 0.03), mat("#2f6f99"), 0.22, 0.5, 0.1);
  }
  if (role === "ate") {
    // Ate at the stall: floral blouse, apron with a coin pouch.
    part(g, box(0.28, 0.3, 0.02), mat("#fbf3e2"), 0, 0.48, 0.17);
    part(g, box(0.1, 0.08, 0.03), mat("#c4652a"), 0.06, 0.42, 0.19);
    for (let i = 0; i < 4; i++) part(g, sphere(0.025, 4), mat("#fff6c2"), -0.1 + i * 0.07, 0.65 - (i % 2) * 0.08, 0.16);
  }
  if (role === "manang") {
    // Manang at the carinderia counter: duster dress, hairnet, towel on the shoulder.
    part(g, cyl(0.17, 0.24, 0.45, 8), mat("#f2c14e"), 0, 0.42, 0);
    part(head, sphere(0.16, 8), mat("#c9c4b8", { opacity: 0.6 }), 0, 0.05, -0.02).scale.set(1, 0.8, 1);
    part(g, box(0.1, 0.04, 0.3), mat(PALETTE.white), 0.17, 0.78, 0);
  }
  if (role === "receptionist") {
    // Polo shirt with a name tag.
    part(g, box(0.08, 0.04, 0.02), mat(PALETTE.white), 0.07, 0.68, 0.17);
    part(g, box(0.12, 0.05, 0.02), mat("#2a7a6e"), 0, 0.78, 0.15);
  }
  if (role === "maitre") {
    // Maître d': black suit, white shirt, bowtie, neat hair.
    part(g, box(0.1, 0.3, 0.02), mat(PALETTE.white), 0, 0.64, 0.17);
    part(g, box(0.1, 0.035, 0.03), mat("#8f3b4b"), 0, 0.77, 0.18);
  }
  if (role === "cleaner") {
    const mop = new THREE.Group();
    part(mop, cyl(0.015, 0.015, 0.9, 5), mat(PALETTE.wood), 0, 0.45, 0);
    part(mop, box(0.22, 0.05, 0.08), mat("#d8d4c8"), 0, 0.02, 0);
    mop.position.set(0.25, 0, 0.18);
    mop.rotation.x = 0.35;
    g.add(mop);
    g.userData.mop = mop;
  }

  g.userData.head = head;
  // Two draw calls per person: the head (it bobs) and everything else.
  bake(head);
  keepLive(head);
  const mop = g.userData.mop as THREE.Object3D | undefined;
  if (mop) keepLive(mop);
  bake(g);
  return g;
}

/** Seated pose: hides the legs under the table and lowers the body. */
export function sit(person: THREE.Group): THREE.Group {
  person.position.y = 0;
  return person;
}

/** A plate the server carries; shown or hidden as they walk. */
export function createTray(): THREE.Group {
  const t = new THREE.Group();
  part(t, cyl(0.16, 0.16, 0.02, 12), mat(PALETTE.steel), 0, 0, 0);
  part(t, cyl(0.1, 0.08, 0.04, 10), mat(PALETTE.white), 0, 0.03, 0);
  part(t, sphere(0.06, 6), mat(PALETTE.adobo), 0, 0.06, 0).scale.set(1, 0.5, 1);
  return t;
}
