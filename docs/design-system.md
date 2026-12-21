# Sukihan design system

Sukihan's UI is **clean, light and red, with a Filipino street layer on top**. About 70% of what you see is the calm base: white cards, thin lines, one strong color (sili red) for the thing you should tap. The other 30% is street detail (fiesta flags, jeepney signs, carinderia karton, sari-sari counters, banig mats), and each motif has one job in the game.

All tokens live at the top of [`src/styles/hud.css`](../src/styles/hud.css). Use the tokens, never raw hex values, in HUD and UI code. The 3D world (`features/restaurant-view`, `features/map-view`) keeps its own palette.

## Principles

1. **One red thing at a time.** Sili red marks the primary action (Shop, Open, Buy) or something urgent. If two things on screen are red, one of them is wrong.
2. **Quiet by default.** White cards, thin lines, soft shadows. No outlines, textures, tilts or handwriting.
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
| `--surface` | `#FFFFFF` | Cards, panels, dialogs, tags |
| `--surface-2` | `#F7F4F0` | Page, muted fills, tracks, segmented controls |
| `--line` | `#E8E2DA` | Card borders, dividers |
| `--line-strong` | `#D5CCC1` | Secondary button borders, inputs |
| `--scrim` | `rgba(28,22,18,.45)` | Behind dialogs |
| `--text` | `#1F1A17` | Main text |
| `--text-2` | `#6E6259` | Secondary text |
| `--text-3` | `#9A8E84` | Captions, hints, done items |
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
- **Radius:** `--r-sm` 8 (small chips, calendar cells), `--r-md` 12 (buttons, items, tags), `--r-lg` 18 (cards, panels, dialogs), `--r-pill` 999 (toasts, chips, labels).
- **Elevation:** `--e-1` for things sitting on the HUD (cards, small buttons); `--e-2` for things floating over the world (panels, dialogs, toasts, table tags).
- **Motion:** `--ease` = `cubic-bezier(.2,.7,.2,1)`; 150ms for taps (scale .96–.98), 220ms for sheets and dialogs (rise 10px + fade). `prefers-reduced-motion` turns all of it off.

## HUD layout

- **Top:** one status card (name, stars, fame, date), the current goal, and the menu button. Sound and pixel art are switches inside the menu.
- **Bottom, four things:** cash with a coin bag, **Kusina** (menu, kitchen gear, chefs), **Negosyo** (shop, goals, chika, spoons, map), and the clock with speed. On the map, Negosyo becomes **Kainan** (back).
- **Patience** is three hearts on a waiting group that empty as they wait (turmeric when restless, red when angry). Timers on orders, food and bills stay small rings.

## Components

- **Card / panel / dialog:** `--surface`, 1px `--line`, `--r-lg`, `--e-2`. Title in the Title style, subtitle in Small `--text-2`.
- **Buttons:**
  - *Primary* `.btn.primary`: a pixel button. `--sili` fill with notched corners (`--notch`) and a hard 3px bottom edge that presses in. The shape lives on `::before`, so focus rings aren't clipped. Inside a motif it takes the motif's tag colors (karton, sari-sari).
  - *Hub* `.hub-btn`: Kusina and Negosyo, the same pixel style, bigger.
  - *Secondary* `.btn`: white, 1px `--line-strong`.
  - *Ghost*: no border (icon buttons, links in `--sili`).
  - The **Shop** button is the one big round primary in the HUD.
- **Selected state** (chips, tabs, markets, prices, toggles): `--sili-50` fill, `--sili` border and text. Segmented controls (tabs, speed) use a `--surface-2` track with a white raised thumb.
- **Progress:** 6–8px tall, `--surface-2` track, `--leaf` fill (or turmeric/sili for meters that can be low).
- **Toast / chika:** white pill, 1px `--line`, `--e-2`; a colored dot on the left gives the tone (leaf good, sili bad). The chika fades after 8s and has a close button.
- **Table tags** (party, order, serve, bill, clear): white pills with `--e-2`; the timer is a small ring in the corner (sili, leaf when it's good news). The order stub is a tiny white caption chip.
- **Labels on the map:** white pills; open cities in `--sili`, available ones in `--turmeric-50`.

## Do / don't

- **Do** use one primary button per dialog. Put it first.
- **Do** keep copy short: a verb on buttons ("Open at 10 AM", "Shop first").
- **Don't** add ink outlines, hard ink drop shadows or textures to the base. Tilts and textures belong only to their motif (karton tags, banig weave).
- **Don't** use red for decoration. If it's red, it's either the action or a problem.
- **Don't** use the sign font for body text or numbers you need to read quickly.
- **Don't** add a motif to a screen that already has one, or put one on a list or form body.
