# Sukihan design system

Sukihan's UI is a **cream-paper game UI in sili red, with a Filipino street layer on top**. About 70% of what you see is the game base: cream paper cards with chunky ink outlines, sticker shadows that press in, hand-cut corners, small tilts and bouncy pop-ins. One strong color (sili red) marks the thing you should tap. The other 30% is street detail (fiesta flags, jeepney signs, carinderia karton, sari-sari counters, banig mats), and each motif has one job in the game.

It should feel like a game, never like a minimal app, and never like a notebook: titles are painted signs (Bungee), not handwriting.

All tokens live at the top of [`src/styles/hud.css`](../src/styles/hud.css). Use the tokens, never raw hex values, in HUD and UI code. The 3D world (`features/restaurant-view`, `features/map-view`) keeps its own palette and its own look: a smooth toy diorama with rounded edges and matte, bright colors. Build models from the helpers in `models/kit.ts` so they follow the graphics level.

## Principles

1. **It's a game.** Everything you can tap is a sticker: ink outline, hard shadow underneath, and it presses down. Things that appear bounce in.
1. **One red thing at a time.** Sili red marks the primary action (Shop, Open, Buy) or something urgent. If two things on screen are red, one of them is wrong.
2. **Warm, not loud.** Cream paper, ink, and red for actions. Tilts are small (1–2°), and only on stickers, tags, toasts and signs, never on text you read for long.
3. **Say it once.** Short labels, one line where possible. Detail lives one tap away (News, Goals, Shop).
4. **Motion means "look here".** Only things that need you now move (request bubbles, the serve and bill tags, the rush badge). Cards never bob.
5. **Thumb first.** Every tappable thing is at least 44px on touch screens.

## The 70 / 30 rule

1. **The base carries the UI.** Lists, text, buttons and forms are always the white base below.
2. **One motif per screen.** A screen never mixes two motifs.
3. **Motifs have jobs.** They only appear on headers, frames, signs and celebrations, never as decoration on body content.

| Screen or moment | Motif | What you see |
|---|---|---|
| Main floor | Fiesta | A thin string of banderitas under the status card. Nothing else. |
| Celebrations (goals, trophies, spoons) | Fiesta | Banderitas drop from the top, a yellow "Fiesta na!" sign swings in, confetti falls. |
| Kusina › Menu, morning special board | Karton | Kraft cardboard header, marker-brown prices in the sign font, price tags tilted −2°. |
| Negosyo › Bili | Sari-sari | Blue painted "BILI NA!" sign with a striped awning, turmeric hand-lettered price tags. |
| Suki deals (end of day) | Banig | A woven mat border around the pick-1-of-3. |
| Map and franchise | Jeepney | Cities as route boards: cream sign, chrome edge; your branches in jeepney red. |
| Main menu | Jeepney | The "SUKIHAN" wordmark as a painted route board. |

### Motif tokens

| Motif | Tokens |
|---|---|
| Fiesta | `--fiesta-red #D8432E` `--fiesta-yellow #F2B705` `--fiesta-blue #2E7DD1` `--fiesta-green #3E9B4F` |
| Jeepney | `--jeep-red #B3261E` `--jeep-cream #FFE8A3` `--jeep-chrome #C9CDD2` |
| Karton | `--karton #C89B6A` `--karton-ink #3A2410` `--karton-marker #8C3B2A` |
| Banig | `--banig-straw #E9DCC2` `--banig-weave #B07A3E` `--banig-violet #7A4E8C` `--banig-teal #2F7A6B` |
| Sari-sari | `--sari-blue #2B5A8C` `--sari-cream #F3EDE0` (+ `--turmeric` tags) |

Every color in `hud.css` comes from a token in `:root`; no rule below it uses a raw hex value.

## Color

| Token | Value | Use |
|---|---|---|
| `--sili` | `#D62F3C` | Primary buttons, selected state, urgent, timers |
| `--sili-600` | `#B8222F` | Primary pressed / hover |
| `--sili-50` | `#FDECEE` | Selected fill, red tint backgrounds |
| `--page` | `#E9E2CF` | Behind everything |
| `--surface` | `#FBF7EE` | Cream paper: cards, panels, dialogs, tags (with `--paper-dots`) |
| `--surface-2` / `--surface-3` | `#F3ECDC` / `#EBE2CC` | Tracks, muted fills, owned items |
| `--ink` | `#2B2622` | Outlines, sticker shadows, main text |
| `--line` / `--line-strong` | `#DDD2BC` / `#C9BCA2` | Thin dividers inside cards only |
| `--scrim` | `rgba(43,38,34,.45)` | Behind dialogs |
| `--text-2` | `#6B6157` | Secondary text (5.5:1 on cream) |
| `--text-3` | `#93877A` | Captions, done items |
| `--leaf` / `--leaf-50` | `#3F8F4E` / `#E9F4EB` | Money in, good news, done, serve and bill |
| `--turmeric` / `--turmeric-50` | `#E8A33D` / `#FDF3E2` | Warnings, stars, tips, restless guests |
| `--wood` | `#8A5A35` | Clearing tables, small carinderia touches |

Bad news reuses `--sili`: there is no separate error red. Contrast: white on `--sili` is about 4.9:1 and `--text-2` on white about 5.8:1, both WCAG AA.

**Stage accents** (the morning special board only): stall kraft `#C9A774`, carinderia chalk green `#2F4A3A`, restaurant `--sili`, fine dining maroon `#8F3B4B`. They appear as a 4px band on top of the board, never as a full background.

## Type

Two fonts, both bundled (no network):

- **Nunito** (600, 700, 800, 900) for everything you read: labels, numbers, lists, buttons.
- **Bungee** (`--font-sign`), a sign-painter display face, only on motif signs: the wordmark, "BILI NA!", karton headers and prices, route boards, "Fiesta na!", the Suki deals title. It has ₱, ñ and Ñ.

| Style | Size / weight | Use |
|---|---|---|
| Display | 44 / 900, tight tracking | Main menu wordmark |
| Title | 20–22 / 800 | Dialog and panel titles |
| Heading | 14–16 / 800 | Card titles, item names |
| Body | 15 / 600 | Paragraphs |
| Small | 12–13 / 700 | Secondary lines |
| Caption | 10–11 / 800, UPPERCASE, `.08em` tracking | Labels: GOAL, FAME, section headers |

Numbers that change (cash, clock, counts, prices) use `font-variant-numeric: tabular-nums` so they don't jiggle.

## Space, radius, elevation, motion

- **Space:** 4px steps: `--s-1` 4, `--s-2` 8, `--s-3` 12, `--s-4` 16, `--s-5` 24, `--s-6` 32.
- **Outlines:** `--bw` 2.5px ink on cards, buttons and HUD pieces; `--bw-sm` 2px on chips, items, tags and map labels. Owned or locked items use a dashed, faded outline.
- **Radius:** hand-cut `--r-wobble` (`16px 20px 15px 18px / 18px 15px 20px 16px`) for cards, panels and dialogs; `--r-wobble-sm` for buttons, items and tags; `--r-pill` for toasts, chips and labels.
- **Elevation (stickers):** `--e-1` = `0 3px 0 ink` under buttons and HUD cards, `--e-press` = `0 1px 0 ink` when pressed, `--e-2` = a soft lift for sheets and dialogs over the world.
- **Motion:** `--ease` for sheets (220ms rise); `--ease-bounce` (`cubic-bezier(.34,1.56,.64,1)`) for pop-ins and taps. Taps press down 2–3px. `prefers-reduced-motion` turns all of it off.

## HUD layout

- **Top:** one status card (name, stars, fame, date), the current goal, and the menu button. Sound and the tutorial are switches inside the menu, and Graphics is a four-way segmented control there (also on the title screen).
- **Bottom, four things:** cash with a coin bag, **Kusina** (menu, kitchen gear, chefs), **Negosyo** (shop, goals, chika, spoons, map), and the clock with speed. On the map, Negosyo becomes **Kainan** (back).
- **Patience** is three hearts on a waiting group that empty as they wait (turmeric when restless, red when angry). Timers on orders, food and bills stay small rings.

## Components

- **Card / panel / dialog:** cream paper with dots, `--bw` ink outline, `--r-wobble`, `--e-2`. Title in Bungee, subtitle in Small `--text-2`.
- **Buttons:**
  - *Primary* `.btn.primary`: a sili sticker. Red fill, ink outline, `--e-1`; presses down on tap. Inside a motif it takes the motif's tag colors (karton cream, sari-sari turmeric), tilted a little.
  - *Hub* `.hub-btn`: Kusina and Negosyo, big sili stickers tilted ±1.5°, with a 4px ink shadow.
  - *Secondary* `.btn`: cream sticker, ink outline, `--e-1`.
  - *Ghost*: no border (icon buttons, links in `--sili`).
  - The **Shop** button is the one big round primary in the HUD.
- **Selected state** (chips, markets, prices, dishes): `--sili-50` fill, `--sili` outline and text, and a `--sili-600` sticker shadow. Segmented controls (tabs, speed) are an ink-outlined track where the picked one is a red sticker.
- **Progress:** 9px tall with a 1.5px ink outline, `--surface-2` track, `--leaf` fill (or turmeric/sili for meters that can be low).
- **Toast / chika:** cream paper pill, ink outline, sticker shadow, tilted ±1°; a colored dot gives the tone (leaf good, sili bad). The chika fades after 8s and has a close button.
- **Table tags** (party, order, serve, bill, clear): ink-outlined stickers that bounce in, each tilted 1.5–2°; the timer is a small ring in the corner. The order stub is a tiny tilted chip.
- **Labels on the map:** white pills; open cities in `--sili`, available ones in `--turmeric-50`.

## Do / don't

- **Do** use one primary button per dialog. Put it first.
- **Do** keep copy short: a verb on buttons ("Open at 10 AM", "Shop first").
- **Do** give every tappable thing an outline and a sticker shadow, so players can tell at a glance what's a button.
- **Don't** tilt long text, lists or forms; tilts are for stickers, tags, toasts and signs.
- **Don't** use handwriting fonts. Painted signs (Bungee) are our voice; that's what keeps us clearly not a notebook UI.
- **Don't** use red for decoration. If it's red, it's either the action or a problem.
- **Don't** use the sign font for body text or numbers you need to read quickly.
- **Don't** add a motif to a screen that already has one, or put one on a list or form body.
