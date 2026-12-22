# Sukihan

*Suki* is the loyal regular every Filipino eatery lives on; *-han* means "the place where". **Sukihan** is the place where everyone's a suki: grow a street stall into a three-Golden-Spoon restaurant and a chain across the Philippines.

A simple restaurant game. Start with a street stall, two plastic tables and one stove, and grow it into a famous restaurant. Everything happens in a cozy 3D view: customers walk in, eat, pay and leave smiling or not.

## How it plays

- **Three numbers:** money, stars (how happy customers are) and fame (how many people know you).
- **One Shop** with five tabs: Tables, Kitchen, Staff, Menu and Decor. Every item says what it does in plain words and appears in the restaurant right away.
- **One goal at a time** with a reward, kept in **Lista** with the chika. The Lista button shows the goal's progress bar and a dot when there's new chika.
- **Chika that helps:** Lista › Chika leads with up to three tips built from your restaurant (the top problem, the weakest star, the next goal), each with a *Show me* button, then the news feed.
- **Status at a glance:** the top-left card says how it's going right now, e.g. "Open · 2 of 9 tables free · 3 in line · 1 to clear", or "Closed · opens 10 AM", in red when something needs you. With a mouse, hover the stars, fame, date, status and cash for what they mean, and hover a table to see what it's doing.
- **Problem bubbles** float over the restaurant ("It's dirty!", "9 people left!"). Tap one to open the Shop on the item that fixes it.
- **Business days** last 20 seconds. Each ends with a short summary and one tip, which you can turn off.
- **Growing places:** Street stall → Carinderia → Restaurant → Big restaurant. Each move gives a bigger room, room for more stoves, and unlocks dishes and decor.
- **Your floor, your layout (Ayos):** tables, stoves and floor decor stand on a half-metre grid. There's no fixed table cap: you can buy another table while one fits with a walkway from the door to the kitchen and to every table. Tap **Ayos** (Negosyo › Bili) to pick pieces up and move them; tables with guests stay put until they leave. A stall fits about 9 tables, a carinderia about 12.
- **Numbers that explain themselves:** every heading on the morning card has a **?** with today's numbers (extra guests from the special, guests and sales at each price, palengke against supplier in pesos, why the plate guess is what it is). Tap your **stars** to see the five things customers rate and what to fix first. Dishes show profit per plate, payback, and *Top kita* / *Paborito* badges.
- **First-day tutorial:** a coach bubble walks new players through one morning and one table (seat, order, serve, bill, clear), then the stars and Ayos. Guests stay patient while it runs. New players choose "Show me how" or "I know how to play" on the welcome card; the coach can also be skipped any time, and the Tutorial switch in the menu turns it off or back on.

### After Act 1: two trophy tracks, played together

- **Golden Spoons** (the made-up *Gintong Kutsara* guide, not Michelin): fill the Taste, Service and Ambience bars past each spoon's line, reach the star target, then invite the secret inspector. They come to eat the next day, in a trench coat, and you get the verdict that night. Three spoons win the track. The Ribeye Steak only appears after the second.
- **Franchise:** an accurate 3D map of the Philippines with real Natural Earth coastlines (86 islands), the Cordillera and Sierra Madre ranges, Mayon, Apo, Kanlaon and Pinatubo, Laguna de Bay, Taal and Lanao, plus cities filled with buildings sized by population. Tap a city to open a branch. Branches send money home every day; opening fast makes them slip, and training lifts them. Luzon first, Visayas at 4 branches, Mindanao at 9. All 21 cities win the track.
- **Both:** if branch happiness falls below 3.5 stars, the inspector hears about it. Win both tracks to become the **Pambansang Sukihan**.

### Losing

You can lose, but the game always warns you first with a red bubble, a flashing money card and a countdown:

- **Bankrupt:** 5 days in a row ending in debt. Staff wages and rent are due every day, so overhiring early is the classic way to go under.
- **Closed for good:** 5 days in a row under 2 stars. Usually caused by a dirty place and long lines.
- **Branches quit:** if franchise happiness falls under 2 stars, your newest branch leaves the chain each day until you train them.
- **Bad luck after the first week:** typhoons keep most people home for a day, and a dirty restaurant can get a health inspector's fine plus a star hit.

Losing clears the save and shows what you built. The test bot plays the whole game without losing on several seeds; a bot that hires everyone on day one goes bankrupt.

### Feel

A guided "Tap!" pointer for goals you finish by buying something, confetti for big moments, and synthesized sounds with a mute button: coins, purchases, goals, the inspector's drumroll and a fanfare.


## A day as manager

A day runs **10 AM to 10 PM**, about three minutes at normal speed (2-3× with Fast). You never cook; you run the place.

1. **Morning prep:** pick today's special (repeating it bores regulars). Buy ingredients at the **palengke** (fresh, 20% cheaper, limited stock) or the **supplier** (always enough, pricier). Then decide how many plates to cook. Too few and you sell out; too many and the food is wasted. The forecast warns you about typhoons.
2. **Service:** customers come in a lunch rush and a dinner rush. Bubbles pop up over the restaurant (complaints, spills, plates waiting at the window, kitchen fires, VIPs, happy guests with tips). Tap them before the ring runs out.
3. **Floor (Diner Dash style):** guests arrive in groups of 1–4 and wait at the door with a patience ring that turns yellow, then red. Too slow and they storm off without paying; a line of 8 scares newcomers away. Tap a group, then tap a table that fits (every third table is a two-top). Tap **Order** at the table; when the kitchen is done, the dish waits at the window, so tap **Serve**. After eating they ask for the bill: tap **💵 Bill** to get paid (a security guard makes sure nobody skips it). Their dishes stay until you tap **Clear**. If you don't, staff seat and clear for you, just slower. Doing it yourself earns tips and stars. The bookkeeping lives in `features/restaurant-view/domain/host-stand.ts`.
4. **Kitchen:** each stove after your own comes with a named chef. Busy days tire them out, and exhausted chefs cook slowly and badly. Give them a day off, or send them to cooking class for a permanent skill boost.

Rules live in `features/restaurant/domain/` (`prep`, `requests`, `chefs`). End-to-end tests build with `VITE_DAY_SECONDS=20` so a whole day fits in a test.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests, including a bot that plays through Act 1
npm run test:e2e   # browser tests (run `npx playwright install chromium` once)
npm run build      # typecheck + production build into dist/
npm run geo        # regenerate the Philippines coastline JSON from world-atlas
```

Controls: drag to turn the camera, pinch or scroll to zoom.

## CI and deploy

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on pull requests and `main`:

1. **Check:** typecheck, unit tests and the production build.
2. **E2E:** the Playwright tests on desktop and phone. If they fail, the report is uploaded as an artifact.

The game is live at <https://sukihan.mbchavezz.workers.dev>. Deploy it with `npm run deploy`.

Saves live in the browser's `localStorage`, so the game also works from any static host (`npm run build`, then serve `dist/`), just without the sign-in button.

## Cloud saves

Hosted on Cloudflare, players can sign in with Google to back up their restaurant and carry on from another device. Playing as a guest works exactly as before.

- **Local first:** the game always saves to `localStorage`. If the cloud is down or over its free limit, play goes on and the next due upload tries again.
- **When it uploads:** every other business day, after a new Golden Spoon or branch, when the page closes with a finished day not backed up, and on "Back up now".
- **What is kept:** the last three saves in one D1 row, so an upload is one write. A long game's save is about 53 KB.
- **Two devices:** each upload names the version it grew from. If another device saved in between, the server refuses (409) and the player picks.
- **What we know about players:** Google's account number only, no name or email. The policy text is in `src/features/cloud-save/policy.ts`, shown in the game and at `/privacy`.

The Worker is in `worker/`, the game's side in `src/features/cloud-save/`, and both share the Zod schemas there.

**Run it locally:** `npm run build` once, then `npm run dev:api` in one terminal and `npm run dev` in another. To sign in there too, add `http://localhost` and `http://localhost:5173` to the Google client's JavaScript origins. The browser tests don't need Google: they use pretend players in a throwaway database.

**Deploy it (once):**

1. `npx wrangler login`, then `npx wrangler d1 create sukihan` and put the printed `database_id` in `wrangler.jsonc`.
2. `npm run deploy`, and note the site's address.
3. In [Google Cloud Console](https://console.cloud.google.com/auth/clients), create a **Web application** client. Add the site's address under **Authorized JavaScript origins**, and publish the app under **Audience**.
4. Put the client ID in `GOOGLE_CLIENT_ID` in `wrangler.jsonc` and run `npm run deploy` again.

### Visit counts

Cloudflare Web Analytics counts visits, guests included, without cookies or `localStorage`. It is off until `ANALYTICS_TOKEN` in `src/config/constants.ts` is set to the token from the Cloudflare dashboard (**Web Analytics**). The token is public by design. The "What we save" text changes with it.

### Moving players to another address

Browser saves belong to one web address. To move the game, build a copy for the old address with `VITE_NEW_HOME` set to the new one. That copy offers **Move my restaurant**, which opens the new address with the save packed inside the link. Keep the old address up: a restaurant can only be moved from there. (The first site, on GitHub Pages, was turned off on 2026-12-23.)

## Project structure

```
src/
├── main.ts                          # entry: fonts, styles, controller
├── app/game-controller.ts           # owns state and the business day; wires rules ↔ 3D ↔ HUD
├── config/constants.ts              # day length, crowd caps, save key
├── features/
│   ├── game-data/                   # dishes, 21 cities, landmarks
│   │   └── generated/philippines.json # real coastlines (npm run geo)
│   ├── restaurant/                  # the rules, no DOM
│   │   ├── state/                   # GameState v3, createGame, Zod save schema
│   │   └── domain/                  # stages, decor, capacity & mood, day planning, shop, problems, goals,
│   │                                #   spoons (bars, inspector), franchise (costs, royalties, regions)
│   ├── restaurant-view/             # three.js main screen
│   │   ├── domain/layout.ts         # where tables, stoves, decor and the queue go per stage (testable)
│   │   ├── domain/quality.ts        # graphics levels and the Auto step-down (testable)
│   │   ├── models/                  # procedural toy-style people, poses, dishes, furniture, kitchen, street, decor
│   │   └── scene/                   # RestaurantScene + CustomerFlow (walk in, sit, eat, pay, leave)
│   ├── map-view/                    # three.js Philippines: islands, landmarks, roads, fields, palms, cities, branches
│   │   └── domain/geo.ts            # projection, point-on-land, road network (testable)
│   ├── cloud-save/                  # Google sign-in, uploads, which save wins (testable); API schemas
│   └── hud/                         # paper-notebook overlay: top cards, sheets (Shop, Spoons, Franchise, City),
│                                    #   summary and reveal cards, guided pointer, confetti
├── lib/                             # seedable rng, number formatting, safe storage, synthesized sound
├── styles/hud.css
└── __tests__/unit/                  # Vitest, mirrors src/
worker/                              # Cloudflare Worker: sign-in, sessions, saves; D1 migrations and API tests
scripts/build-ph-geo.mjs             # Natural Earth → simplified coastline JSON
e2e/                                 # Playwright journeys (+ a late-game save fixture)
```

### Design notes

- **One day = plan, play, close.** `planDay` is pure: it works out the day from the restaurant at opening time. The 3D crowd acts it out, and each diner pays as they leave. `closeDay` books the rest without double-counting.
- **The rules decide, the UI asks.** Every purchase goes through `buy()`, which returns `{ ok } | { ok: false, reason }` so the HUD can say why something can't be bought.
- **Balance is tested.** `playthrough.ts` is a bot that plays like a sensible player. The tests check it finishes Act 1 in 25–90 days and wins both trophy tracks within 330 days without going broke, on several seeds. It currently lands at about day 45 for Act 1, about day 145 for three spoons and about day 265 for all 21 cities. Retune numbers there first.
- **Saves are validated** with Zod before loading. Act 1 saves (v3) upgrade to v4 with the tracks switched off; older saves start fresh.
- **All player text is escaped** before it joins HTML, and every `data-*` value is checked before it reaches a command.

## Adding content

- **Dish:** add it to `DISHES` in `game-data/domain/dishes.ts` (price, cost, appeal, recipe cost, fame, smallest stage).
- **Decor:** add it to `DECOR` in `restaurant/domain/decor.ts`, give it a model in `restaurant-view/models/decor.ts` and a spot in `layout.ts`. Floor decor the player places instead goes in `FLOOR_ITEMS` in `restaurant/domain/floor.domain.ts` with a footprint.
- **Goal:** add it to `GOALS` in `restaurant/domain/goals.domain.ts`. Goals run in order.

## Human control first

Nobody helps on the floor until you hire them (`features/restaurant/domain/upgrades.domain.ts`, `floorHelp`):
a **receptionist** seats groups, **servers** take orders and carry plates, **cleaners** (or servers, slower) clear tables.
You're always faster than staff. Groups that wait too long in line, for an order, or for their food storm off without paying.
**Fast** is 2×: guests lose patience twice as quickly while staff keep a human pace, so they fall behind.

Cheaper upgrades fill the gap between big purchases: waiting bench and TV (patience), GCash QR stand (bigger bills),
bell at the window (servers serve sooner), pressure cooker (faster cooking), karaoke (cozy and fame), and a security guard for restaurants and fine dining.

The reception changes with the place: Ate's cash box at the stall, Manang's cashier counter at the carinderia,
a host stand at the restaurant and a maître d' podium in fine dining. Cooks walk to the fridge and carry plates
to the window, flames flicker under the pots, servers and cleaners walk to the tables they're working, and the
street around you has shophouses, apartments, power lines, traffic and people (`scene/street.ts`).

## Look and feel

- **Design system:** a clean, light base in sili red with a Filipino street layer on top (fiesta, karton, sari-sari, banig, jeepney), one motif per screen. Documented in [`docs/design-system.md`](docs/design-system.md); asset licenses in [`ASSETS_LICENSES.md`](ASSETS_LICENSES.md).
- **Three hubs:** the bottom bar is just cash, **Kusina** (menu, gear, chefs), **Lista** (chika and goals), **Negosyo** (shop, spoons, map) and the clock. Each evening a **Suki deal** offers three items at a quarter off; pick one or skip.
- **Pixel food art:** every dish is a 16×16 sprite (`features/food-art/sprites.ts`), shown in orders, in the Shop menu and in the morning prep card. On the tables each dish is a small 3D model (`models/dishes.ts`).
- **Toy diorama:** rounded, smooth-shaded models built in code (no downloaded assets). People have jointed arms and legs and walk, sit, eat, cook and mop (`models/person-pose.ts`).
- **Graphics setting:** Auto, Low, Medium or High in the main menu. It is saved on the device, so a new game keeps it.
- **Carinderia props:** ulam chalkboard (lists your menu), rice kaldero, stand fan, condiment trays (patis, toyo, suka, calamansi), banig placemats, a parked tricycle and the "Bawal ang mangutang" sign. Buyable extras: banderitas, sorbetes cart, capiz lamps.
- **Dialogue:** guests and chefs talk in Taglish (`features/dialogue/lines.ts`), with several lines per moment and no repeats back to back.
- **Mobile first:** every tappable thing is at least 44px on touch screens, and e2e tests run on a Pixel 7 profile as well as desktop.

## Performance

Static models are baked (`bake` in `models/kit.ts`): every plain mesh under a table, a room, a person or the whole street block
is merged into one mesh per finish (matte, shiny, glowing) with per-vertex colours. Moving parts are marked with `keepLive` (plates, doors, fan heads, fish, lamp bulbs).
Each person is a single skinned mesh, and guests share 24 looks, so a new arrival costs one draw call and no modelling.

**Graphics levels** (`domain/quality.ts`) set the pixel ratio, shadow size and how often shadows are redrawn, corner rounding, segment counts, small extras and metal reflections.
On Auto, the game starts at a level that suits the device and steps down if it stays under 40 fps for about four seconds; it never steps back up by itself.
Changing the level mid-day rebuilds the models in place and keeps the guests, the clock and the camera.

Heaviest frame at lunch rush on the late-game save, on a desktop with a graphics card (before these models: up to 514 draw calls and 74k triangles):

| Level | Draw calls | Triangles |
|---|---|---|
| Low | 128–231 | 99k–151k |
| Medium | 159–278 | 245k–445k |
| High | 186–270 | 584k–737k |

Open the game with `?perf` to see fps, draw calls, triangles and the active level.

## Calendar, rushes and sound

- **Calendar** (`domain/calendar.domain.ts`): day 1 is Monday, 4 January 2027, and every day is a real date. Tap the date under your restaurant's name for the month view: past days tinted by profit, paydays (₱, the 15th and the last day of the month, +15% guests), holidays (★, +25%), and weekends (+15%).
- **Weekday vs weekend:** weekdays bring office workers (big lunch rush around noon, mostly solo diners and pairs); weekends bring families and barkadas (later lunch, big dinner rush around 6 PM, bigger groups).
- **Rushes:** a "Lunch rush" / "Dinner rush" badge by the clock, with the kitchen bell and a toast when one starts.
- **City sounds** (`lib/ambience.ts`): synthesized from noise. Traffic rumble, the murmur of diners (louder when full), kitchen sizzle, rain in a typhoon, jeepney horns, tricycles putt-putting past, morning birds, evening crickets, pans clanking. Mute turns it all off.
