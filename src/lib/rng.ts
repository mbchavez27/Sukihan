/** A source of random numbers in [0, 1). Injected so the simulation is testable. */
export type Rng = () => number;

export const mathRng: Rng = () => Math.random();

/** Deterministic generator (mulberry32) for tests and replays. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const between = (rng: Rng, min: number, max: number): number => min + rng() * (max - min);

export function pickOne<T>(rng: Rng, items: ReadonlyArray<T>): T {
  const item = items[Math.floor(rng() * items.length)];
  if (item === undefined) throw new Error(`pickOne called with an empty list`);
  return item;
}

export function pickWeighted<T>(rng: Rng, entries: ReadonlyArray<readonly [number, T]>): T | undefined {
  const total = entries.reduce((sum, [w]) => sum + w, 0);
  let roll = rng() * total;
  for (const [w, item] of entries) {
    roll -= w;
    if (roll <= 0) return item;
  }
  return entries.at(-1)?.[1];
}
