# Assets and licenses

Every asset Sukihan ships, and where it comes from. Add a row before adding any third-party file.

| Asset | Where | Source | License |
|---|---|---|---|
| Nunito font | `@fontsource/nunito` | Vernon Adams, Cyreal, Jacques Le Bailly | SIL Open Font License 1.1 |
| Bungee font (sign-painter display) | `@fontsource/bungee` | David Jonathan Ross, The Bungee Project Authors | SIL Open Font License 1.1 |
| Pixel food sprites | `src/features/food-art` | Drawn in code for Sukihan | Ours |
| 3D restaurant, street and map models | `src/features/restaurant-view`, `src/features/map-view` | Built in code with three.js primitives | Ours |
| Sound effects and ambience | `src/lib/sound.ts`, `src/lib/ambience.ts` | Synthesized with the Web Audio API | Ours |
| UI motifs (banderitas, karton, sari-sari, banig, jeepney) | `src/styles/hud.css` | Pure CSS | Ours |
| Philippine coastlines | `src/features/game-data/generated/philippines.json` (built by `scripts/build-ph-geo.mjs`) | Natural Earth 1:10m via world-atlas@2 | Public domain |

No brand logos, mascots, or third-party icon sets are used. UI icons are simple SVG paths drawn for Sukihan (`src/features/hud/components/html.ts`).

Libraries (three.js MIT, zod MIT) are listed in `package.json` with their own licenses.
