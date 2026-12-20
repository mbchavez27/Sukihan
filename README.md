# Kainan Tycoon

A simple restaurant game. Start with a street stall, two plastic tables and one stove, and grow it into a famous restaurant. Everything happens in a cozy 3D view: customers walk in, eat, pay and leave smiling or not.

## How it plays

- **Three numbers:** money, stars (how happy customers are) and fame (how many people know you).
- **One Shop** with five tabs: Tables, Kitchen, Staff, Menu and Decor. Every item says what it does in plain words and appears in the restaurant right away.
- **One goal at a time** in the bar at the top, with a reward.
- **Problem bubbles** float over the restaurant ("It's dirty!", "9 people left!"). Tap one to open the Shop on the item that fixes it.
- **Business days** last 20 seconds. Each ends with a short summary and one tip, which you can turn off.
- **Growing places:** Street stall → Carinderia → Restaurant → Big restaurant. Each move gives room for more tables and stoves and unlocks dishes and decor.

Act 1 (stall to restaurant) is in. Next come two trophy tracks you can chase together: **Golden Spoons** for your flagship (a made-up guide, not Michelin) and **Franchise** across an accurate 3D map of the Philippines.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests, including a bot that plays through Act 1
npm run test:e2e   # browser tests (run `npx playwright install chromium` once)
npm run build      # typecheck + production build into dist/
```

Controls: drag to turn the camera, pinch or scroll to zoom.

## Project structure

```
src/
├── main.ts                          # entry: fonts, styles, controller
├── app/game-controller.ts           # owns state and the business day; wires rules ↔ 3D ↔ HUD
├── config/constants.ts              # day length, crowd caps, save key
├── features/
│   ├── game-data/                   # dishes (+ cities and island outlines for the coming map)
│   ├── restaurant/                  # the rules, no DOM
│   │   ├── state/                   # GameState v3, createGame, Zod save schema
│   │   └── domain/                  # stages, decor, capacity & mood, day planning, shop, problems, goals
│   ├── restaurant-view/             # three.js main screen
│   │   ├── domain/layout.ts         # where tables, stoves, decor and the queue go per stage (testable)
│   │   ├── models/                  # procedural low-poly people, furniture, kitchen, stall, decor
│   │   └── scene/                   # RestaurantScene + CustomerFlow (walk in, sit, eat, pay, leave)
│   └── hud/                         # paper-notebook overlay: top cards, Shop sheet, summary, toasts
├── lib/                             # seedable rng, number formatting, safe storage
├── styles/hud.css
└── __tests__/unit/                  # Vitest, mirrors src/
e2e/                                 # Playwright journeys
```

### Design notes

- **One day = plan, play, close.** `planDay` is pure: it works out the day from the restaurant at opening time. The 3D crowd acts it out, and each diner pays as they leave. `closeDay` books the rest without double-counting.
- **The rules decide, the UI asks.** Every purchase goes through `buy()`, which returns `{ ok } | { ok: false, reason }` so the HUD can say why something can't be bought.
- **Balance is tested.** `playthrough.ts` is a bot that plays like a sensible new player. The test checks it finishes Act 1 in 25–90 days without going broke, on several seeds. Retune numbers there first.
- **Saves are validated** with Zod before loading. Older saves start a fresh game.
- **All player text is escaped** before it joins HTML, and every `data-*` value is checked before it reaches a command.

## Adding content

- **Dish:** add it to `DISHES` in `game-data/domain/dishes.ts` (price, cost, appeal, recipe cost, fame, smallest stage).
- **Decor:** add it to `DECOR` in `restaurant/domain/decor.ts`, give it a model in `restaurant-view/models/decor.ts` and a spot in `layout.ts`.
- **Goal:** add it to `GOALS` in `restaurant/domain/goals.domain.ts`. Goals run in order.
