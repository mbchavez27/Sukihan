# Sukihan design system

Sukihan's UI is **clean, light and red**. The 3D restaurant is the star: the HUD stays quiet, uses one strong color (sili red) for the thing you should tap, and leaves everything else white and calm.

All tokens live at the top of [`src/styles/hud.css`](../src/styles/hud.css). Use the tokens, never raw hex values, in HUD and UI code. The 3D world (`features/restaurant-view`, `features/map-view`) keeps its own palette.

## Principles

1. **One red thing at a time.** Sili red marks the primary action (Shop, Open, Buy) or something urgent. If two things on screen are red, one of them is wrong.
2. **Quiet by default.** White cards, thin lines, soft shadows. No outlines, textures, tilts or handwriting.
3. **Say it once.** Short labels, one line where possible. Detail lives one tap away (News, Goals, Shop).
4. **Motion means "look here".** Only things that need you now move (request bubbles, the serve and bill tags, the rush badge). Cards never bob.
5. **Thumb first.** Every tappable thing is at least 44px on touch screens.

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

Nunito only (bundled with `@fontsource/nunito`: 600, 700, 800, 900).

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

## Components

- **Card / panel / dialog:** `--surface`, 1px `--line`, `--r-lg`, `--e-2`. Title in the Title style, subtitle in Small `--text-2`.
- **Buttons:**
  - *Primary* `.btn.primary`: `--sili` fill, white text, `--r-md`; pressed `--sili-600`.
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
- **Don't** add borders thicker than 1px (1.5px only for selected rings), tilt anything, or add textures.
- **Don't** use red for decoration. If it's red, it's either the action or a problem.
- **Don't** bring back handwriting fonts; personality comes from the Taglish copy, the food sprites and the 3D world.
