import type { Rng } from "@/lib/rng";

/**
 * Everything people say in the game, in Taglish, several ways each so it doesn't get stale.
 * `{dish}`, `{name}`, `{n}` and `{brand}` are filled in by `say`.
 */
export const LINES = {
  morning: [
    "Magandang umaga, boss!", "Rise and shine. The palengke opens early.", "Gising na! The rice won't cook itself.",
    "Bagong araw, bagong benta.", "Coffee first, then sinaing.", "Another day, another kaldero of rice.",
  ],
  order: [
    "{dish} po!", "Isang {dish}, extra rice!", "Ano'ng masarap dito? Sige, {dish}.", "{dish} please, gutom na gutom na ako!",
    "Pa-order po ng {dish}.", "{dish}, tapos unli-rice sana…", "Yung {dish} nga po, yung bestseller!", "{dish} for the table!",
  ],
  served: [
    "Sarap!", "Ang bilis! Salamat po.", "Amoy pa lang, busog na.", "Ito na 'yun!", "Uy, mainit-init pa!", "Wow, picture muna!",
  ],
  leaveHappy: [
    "Babalik kami!", "Solid! 10/10.", "Busog lusog!", "Next time ulit, ha!", "Sulit na sulit!", "Ipagkakalat ko 'to sa GC!",
  ],
  leaveAngry: [
    "Ang tagal…", "Hindi na ako babalik.", "Matabang…", "Sayang pera.", "Grabe yung pila.", "Sa kabila na lang kami.",
  ],
  extraRice: ["Extra rice po!", "Isa pang rice, please!", "Unli rice, 'di ba? Isa pa!", "Pa-refill ng kanin po.", "Kanin pa! Ang sarap ng sabaw."],
  billOut: ["Bill out po!", "Pa-bill na kami.", "Magkano lahat?", "Pakisingil na po.", "GCash po ba pwede?", "Hati-hati tayo, ha."],
  seatedFast: ["Ay, salamat!", "Ang bait ng host!", "Tara, upo na tayo.", "Finally, upuan!"],
  waitingLong: ["Ang tagal naman…", "Kuya, may upuan pa ba?", "Gutom na kami!", "Ilang minuto pa po?"],
  chefTired: ["Pagod na po ako, boss.", "Pahinga muna sana…", "Ang sakit na ng likod ko.", "Isa pang order, bibigay na ako."],
  chefFresh: ["Game na, boss!", "Ready na ang kawali!", "Sige, ilaban natin 'to!", "Tara, luto na!"],
  niceDay: ["Customers were happy today.", "Good vibes all day.", "Busog ang lahat. Nice!", "Smooth service, boss."],
} as const;

export type LineKind = keyof typeof LINES;

/** What happened with each live request, handled or missed. */
export const REQUEST_LINES = {
  handled: {
    complaint: ["Sorry said, halo-halo on the house. They stayed.", "You listened, they calmed down. Crisis averted.", "A free dessert and a smile. Complaint gone."],
    spill: ["Mopped up. No one slipped.", "Sahig: spotless again.", "Wet floor sign up, mess gone."],
    tip: ["Salamat po! Tip pocketed.", "A tip and a thumbs up!", "They left extra for the crew."],
    "order-up": ["Plates out while they're hot.", "Hot food, happy table.", "Served before it got cold."],
    fire: ["Fire out! Kitchen saved.", "Fire blanket to the rescue!", "Close call. The kawali survives."],
    vip: ["The VIP loved the welcome.", "VIP greeted, photo taken, post incoming.", "Red carpet treatment. They're impressed."],
  },
  missed: {
    complaint: ["Ignored complaint. They walked out without paying.", "They left in a huff, no payment.", "Bad review incoming…"],
    spill: ["Nobody mopped. The floor's a mess.", "Someone slipped on the spill. Aray!", "The spill got tracked everywhere."],
    tip: ["The happy guest left without tipping.", "Missed the tip. Sayang!", "They waited to tip, then gave up."],
    "order-up": ["Plates went cold at the window.", "Cold food. Guests noticed.", "The plates waited too long."],
    fire: ["The fire spread! Repairs needed.", "Smoke everywhere. That'll cost you.", "The stove's toast. Repairs!"],
    vip: ["The VIP felt snubbed.", "The VIP left unimpressed.", "No welcome for the VIP. Awkward."],
  },
} as const;

type Vars = Readonly<Record<string, string | number>>;
const last = new Map<string, number>();

/** A random line from a pool, never the same one twice in a row, with `{placeholders}` filled in. */
export function pick(key: string, pool: ReadonlyArray<string>, rng: Rng = Math.random, vars: Vars = {}): string {
  if (pool.length === 0) return "";
  let i = Math.floor(rng() * pool.length);
  if (pool.length > 1 && i === last.get(key)) i = (i + 1) % pool.length;
  last.set(key, i);
  return (pool[i] ?? "").replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}

export const say = (kind: LineKind, vars: Vars = {}, rng: Rng = Math.random): string => pick(kind, LINES[kind], rng, vars);
