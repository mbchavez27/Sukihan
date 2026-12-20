# Kainan Tycoon

A restaurant tycoon game on a 3D map of the Philippines. Start with one carinderia and ₱600k, then grow into a national chain across 21 cities, from Laoag to General Santos.

The map is drawn in WebGL with three.js: extruded low-poly islands, animated water, cities that grow buildings as you open branches, supply routes, typhoon spirals and a day-night cycle. The HUD is a hand-drawn paper notebook in the spirit of cozy browser city builders like CityRT: cream taped sheets, ink outlines, coral marker highlights, a doodle toolbar, map overlays and a sticky-note news feed ("Chika"). Fonts (Kalam, Nunito) are bundled, so it runs offline.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run test:e2e   # browser tests (Playwright; run `npx playwright install chromium` once)
npm run build      # typecheck + production build into dist/
```

## Controls

| Action | Mouse | Touch |
| --- | --- | --- |
| Pan | Left drag | One-finger drag |
| Zoom | Scroll | Pinch |
| Rotate / tilt | Right drag | Two-finger twist / drag |
| Select a city | Click it or its label | Tap |

## Gameplay systems

- **Branches**: five formats (Carinderia, Mall Kiosk, Casual Diner, Cloud Kitchen, Fine Dining). Each branch is limited by seats or counter, cooks or servers. The branch panel names the bottleneck.
- **Staff**: hiring, skill growth, morale, cleanliness, quitting, and managers who auto-staff.
- **Menu and prices**: 15 dishes, a chain-wide price level judged against each city's wealth, ingredient tiers, wage level.
- **Research**: 17 upgrades that unlock dishes, formats and multipliers.
- **Expansion**: city markets differ in size, wealth, rent and competition. Island groups without a supply hub pay 25% more for food. Franchises arrive late game.
- **Events**: critics, inspectors, typhoons, fiestas, viral videos, rent hikes, investors, strikes and more. Some need a decision.
- **Finance**: loans with a credit limit, overdraft interest, a daily ledger, company valuation and equity.
- **Restaurant view**: each branch opens a 3D cutaway that matches its format (turo-turo carinderia, diner booths, fine-dining chandeliers, kiosk counter, cloud kitchen with riders). Diners, queues, staff, steam and dirt follow the simulation.
- **Info views**: colour the map by your presence, brand awareness, wealth, competition or branch profit.

## Project structure

```
src/
├── main.ts                       # entry: mounts the controller
├── app/game-controller.ts        # owns state + clock; wires simulation ↔ world ↔ HUD
├── config/constants.ts           # tick length, autosave, storage key
├── features/
│   ├── game-data/                # static content: cities, formats, dishes, research, map outlines
│   ├── simulation/               # pure game rules, no DOM
│   │   ├── state/                # GameState types, createGame, Zod save schema
│   │   └── domain/               # demand, capacity, staffing, events, goals, finance, commands
│   ├── branch-view/              # 3D restaurant diorama for the branch panel
│   │   ├── domain/floor-plan.ts  # where tables, stoves, counters and queues go (testable)
│   │   ├── models/               # procedural low-poly people, furniture, kitchen, scooters, signage
│   │   └── scene/                # BranchDiorama: room build + animated diners, staff, steam, dirt
│   ├── world/                    # three.js scene
│   │   ├── domain/world-view.ts  # derives what the map shows from GameState (testable)
│   │   └── scene/                # world, ocean shader, islands, scenery, city markers, routes, storms
│   └── hud/                      # paper-notebook DOM overlay
│       ├── hud.ts                # top strip, toolbar, panel slot, clock, action dispatch
│       ├── panels/               # one file per panel, returning HTML
│       ├── components/           # dialog, branch floor canvas, finance chart, html helpers
│       └── domain/               # open-panel union, data-attribute parsers
├── lib/                          # rng (seedable), number formatting, safe storage
├── styles/hud.css
├── types/                        # ambient types
└── __tests__/unit/               # Vitest, mirrors src/
e2e/                              # Playwright journeys
```

### Design notes

- **Rules live in `features/simulation`** and never touch the DOM. One `GameState` object is mutated by the daily tick and by player commands; commands return `{ ok: true } | { ok: false, reason }` so the HUD can explain refusals.
- **Randomness is injected** (`Rng`), so tests use `seededRng` and are deterministic.
- **Saves are validated with Zod** (`parseSave`) before loading, and storage access is guarded because `localStorage` can throw.
- **The world never reads game state directly.** `toWorldView` turns state into a small view model, and the scene only rebuilds buildings or routes when that view's structure changes.
- **The HUD escapes all player text** (`esc`) and parses every `data-*` value through a guard before it reaches a command.

## Adding content

- New city: add it to `CITIES` (and its id to `CityId`) in `game-data/domain/cities.ts`.
- New dish or research: `dishes.ts` / `tech.ts`; research can unlock dishes through `unlocksDishes`.
- New event: write an `EventFn` in `simulation/domain/events.domain.ts` and add it to the weighted table in `rollEvent`.
- New panel: add a renderer in `hud/panels/`, a `ToolPanel` id in `hud/domain/hud-state.ts`, and an icon in `components/html.ts`.

## Ideas for later

Per-branch menus, regional dish preferences, rival chains on the map, delivery rider sim, multiplayer leaderboards, sound.
