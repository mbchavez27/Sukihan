import type { StageLevel } from "./stages";

export type DecorId = "plants" | "parol" | "banderitas" | "signboard" | "lights" | "sorbetes" | "mural" | "capiz" | "aircon" | "aquarium" | "chandelier";

export interface Decor {
  readonly id: DecorId;
  readonly name: string;
  readonly price: number;
  /** Ambience points; more points make the place feel nicer. */
  readonly points: number;
  /** One-time fame boost (signs and showpieces get noticed). */
  readonly fame: number;
  readonly minStage: StageLevel;
  readonly blurb: string;
}

export const DECOR: ReadonlyArray<Decor> = [
  { id: "plants", name: "Potted plants", price: 1500, points: 1, fame: 0, minStage: 0, blurb: "A little green goes a long way." },
  { id: "parol", name: "Parol lanterns", price: 3000, points: 2, fame: 3, minStage: 0, blurb: "Glowing star lanterns. Very pasko." },
  { id: "banderitas", name: "Banderitas", price: 2000, points: 1, fame: 4, minStage: 0, blurb: "Fiesta flags overhead. Every day is a fiesta!" },
  { id: "signboard", name: "Signboard", price: 4000, points: 2, fame: 15, minStage: 0, blurb: "Your name, big. People notice." },
  { id: "lights", name: "Fairy lights", price: 5000, points: 2, fame: 3, minStage: 1, blurb: "Warm lights for the evening crowd." },
  { id: "sorbetes", name: "Sorbetes cart", price: 6000, points: 2, fame: 10, minStage: 1, blurb: "Mang Sorbetero parks out front. Kids drag their parents in." },
  { id: "mural", name: "Wall mural", price: 7000, points: 3, fame: 8, minStage: 1, blurb: "A painted jeepney scene. Very Instagram." },
  { id: "capiz", name: "Capiz lamps", price: 12_000, points: 3, fame: 8, minStage: 2, blurb: "Pearly capiz-shell lamps. Lola's house, but fancy." },
  { id: "aircon", name: "Aircon", price: 18_000, points: 4, fame: 5, minStage: 2, blurb: "Nobody likes sweating over sinigang." },
  { id: "aquarium", name: "Aquarium", price: 25_000, points: 4, fame: 10, minStage: 2, blurb: "Kids love it. Parents stay longer." },
  { id: "chandelier", name: "Chandelier", price: 40_000, points: 5, fame: 15, minStage: 3, blurb: "Fancy. Very fancy." },
];

const BY_ID = new Map<string, Decor>(DECOR.map((d) => [d.id, d]));
export function getDecor(id: DecorId): Decor {
  const d = BY_ID.get(id);
  if (!d) throw new Error(`Unknown decor id: ${id}`);
  return d;
}
export const isDecorId = (v: string): v is DecorId => BY_ID.has(v);
