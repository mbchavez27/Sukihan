import type { DishId } from "@/features/game-data";

/**
 * Pixel food art, 16×16. Each letter is one pixel from PALETTE; "." is see-through.
 * Most dishes sit on a round vessel (plate, bowl, sizzling plate or board): only the food inside the rim is drawn
 * by hand, and the round outline comes from the template. Drinks are drawn whole.
 */
export const SIZE = 16;

export const PALETTE: Readonly<Record<string, string>> = {
  k: "#2b2622", w: "#fffdf7", g: "#d6cfbd", R: "#e9dfc6", x: "#3a3633", X: "#9a6a42",
  b: "#6b3a1f", B: "#3f2212", e: "#fffdf0", y: "#f6c431", t: "#8a3b22", M: "#9a5a35",
  n: "#ecc55e", N: "#c99a33", G: "#5c9b3c", c: "#e2704f", Z: "#a6d24f", l: "#dd9a35", L: "#a8641c",
  f: "#d94a3a", s: "#d8b27a", j: "#efe6d2", p: "#e9a38a", P: "#f8e3d2", a: "#c4652a", z: "#c8782a",
  m: "#7a4a9a", i: "#eef8fb", I: "#bcdbe6", q: "#d9eef4", u: "#c79a6b", h: "#3a2a1e", o: "#e48b2f",
  d: "#7a2f22", C: "#f2d14b", Y: "#e2a04a", Q: "#7bb662",
};

type Vessel = "plate" | "bowl" | "sizzle" | "board";
/** Rim colour per vessel. */
const RIM: Readonly<Record<Vessel, string>> = { plate: "w", bowl: "g", sizzle: "x", board: "X" };
/** Widths of the seven food rows inside the rim (rows 4–10 of the sprite). */
export const FOOD_ROW_WIDTHS = [10, 12, 12, 12, 12, 12, 10] as const;

interface Round { readonly vessel: Vessel; readonly food: readonly [string, string, string, string, string, string, string] }

const ROUND: Partial<Record<DishId, Round>> = {
  adobo: { vessel: "plate", food: ["wbbbwwRRRw", "wbBbbwRRRRRw", "bbBbbbwRRRRR", "bBbbBbbwRRRw", "wbbBbbbwwRww", "wwbbbBbwwwww", "wwwbbbwwww"] },
  silog: { vessel: "plate", food: ["RRRwweeeew", "RRRRRweeeeew", "RRRRweeyyeew", "RRRRweeyyeew", "wRRwwweeeeww", "ttMttMwwwwww", "wtttMttwww"] },
  pancit: { vessel: "plate", food: ["wnNnnnNnnw", "wnnGnnNncnnw", "nNnnnNnnnnGn", "nnncnnGnNnnn", "nGnnNnnnnncn", "wnnnnnGnnZZw", "wwnNnnnZZw"] },
  lumpia: { vessel: "plate", food: ["wwwwwwwwww", "LlllllllLwww", "wLllllllllLw", "LlllllllLwww", "wwwwwwwkkkkw", "wLllllLkfffk", "wwwwwwkkkk"] },
  sinigang: { vessel: "bowl", food: ["sssGGsssss", "spPssGGssfss", "sPpPssGsffss", "ssssjjssssss", "sGGssjjspPss", "ssGGssssPpss", "ssssffssss"] },
  inasal: { vessel: "plate", food: ["wooohoowww", "wohoooohwRRw", "ooohooohoRRR", "ohooohoooRRR", "wooohoowwRRw", "wwoohowwZZww", "wwwwwwwZww"] },
  sisig: { vessel: "sizzle", food: ["xpMpMpMpxx", "xMpMfMpMpMxx", "pMpeeeepMpMx", "MpeeyyeepMpx", "pMpeeeeMpMfx", "xMpMGMpMpMxx", "xxpMpMpMxx"] },
  lechon: { vessel: "plate", food: ["wwaaawwaaw", "waaPaawaaaPw", "aPPPpaaPPPpw", "wpppwwaPPpww", "waaaPawwzzzw", "aPPPpawwzzzw", "wpppwwwwww"] },
  burger: { vessel: "plate", food: ["wwwYYYYYww", "wwYYYYYYYYww", "wYYYeYYeYYYw", "wQQQQQQQQQQw", "wBBBBBBBBBBw", "wyyyyyyyyyyw", "wYYYYYYYYw"] },
  karekare: { vessel: "bowl", food: ["zzzzMMzzzz", "zzGGzMjMzzmz", "zGGzzMMzzmmz", "zzzzzzzzzzzz", "zMjMzzGGzzzz", "zMMzzzzGGzmz", "zzzzzzzzmz"] },
  bulalo: { vessel: "bowl", food: ["sssssCCsss", "ssjjjssCCsss", "sjjBjjsCCsGs", "sjjjjssssGGs", "ssMMsssGGsss", "sMMMssssssss", "ssssssssss"] },
  belly: { vessel: "plate", food: ["wwaaaaaaww", "waaPPPPaaaww", "aPpPPPpPaaaw", "aPpPppPpPaaw", "aPpPPPpPaaww", "waPPPPPaaZGw", "wwaaaawwww"] },
  steak: { vessel: "board", food: ["XXXXXXXXXX", "XXdddddXXGXX", "XdddhddddXGX", "XddddddhdXXX", "XdhddddddCCX", "XXdddddXXCCX", "XXXXXXXXXX"] },
};

/** Drinks and desserts in a tall glass, drawn whole. */
const WHOLE: Partial<Record<DishId, readonly string[]>> = {
  halohalo: [
    "................",
    "......kkkk......",
    ".....kmmmmk.....",
    "....kmyyymmk....",
    "...kiiiiiiiik...",
    "...kqiIiiiIqk...",
    "...kqiiIiiiqk...",
    "...kqfcmGcfqk...",
    "...kqGcmfcGqk...",
    "...kquuuuuuqk...",
    "...kquuiuuuqk...",
    "....kqqqqqqk....",
    ".....kkkkkk.....",
    "......kqqk......",
    ".....kkkkkk.....",
    "................",
  ],
  milktea: [
    "........kk......",
    ".......kk.......",
    "....kkkkkkkk....",
    "....kqqkqqqk....",
    "....kuuuuuuk....",
    "....kuuuuuuk....",
    "....kuuuuuuk....",
    "....kuuuuuuk....",
    "....kuuuuuuk....",
    "....kuhuuhuk....",
    "....khuhhuhk....",
    "....kuhhuhhk....",
    ".....kkkkkk.....",
    "................",
    "................",
    "................",
  ],
};

/** Outline rows of the round vessel template: k = outline, ~ = rim, # = food goes here. */
const TEMPLATE = [
  "................",
  "................",
  "....kkkkkkkk....",
  "..kk~~~~~~~~kk..",
  ".k~##########~k.",
  "k~############~k",
  "k~############~k",
  "k~############~k",
  "k~############~k",
  "k~############~k",
  ".k~##########~k.",
  "..kk~~~~~~~~kk..",
  "....kkkkkkkk....",
  "................",
  "................",
  "................",
] as const;

/** The 16 rows of one dish's sprite. Unknown dishes get a plain plate of rice. */
export function spriteRows(id: DishId): string[] {
  const whole = WHOLE[id];
  if (whole) return [...whole];
  const round = ROUND[id] ?? { vessel: "plate" as const, food: ["RRRRRRRRRR", "RRRRRRRRRRRR", "RRRRRRRRRRRR", "RRRRRRRRRRRR", "RRRRRRRRRRRR", "RRRRRRRRRRRR", "RRRRRRRRRR"] as const };
  const rim = RIM[round.vessel];
  return TEMPLATE.map((row, r) => {
    const food = r >= 4 && r <= 10 ? round.food[r - 4] ?? "" : "";
    let k = 0;
    return [...row].map((ch) => (ch === "~" ? rim : ch === "#" ? food[k++] ?? rim : ch)).join("");
  });
}

/** Every dish that has hand-drawn art (for tests). */
export const DRAWN: ReadonlyArray<DishId> = [...Object.keys(ROUND), ...Object.keys(WHOLE)] as DishId[];
export const roundFood = (id: DishId): ReadonlyArray<string> | undefined => ROUND[id]?.food;
