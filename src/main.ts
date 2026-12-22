// Fonts are bundled so the game works offline and without third-party requests.
import "@fontsource/nunito/latin-600.css";
import "@fontsource/nunito/latin-700.css";
import "@fontsource/nunito/latin-800.css";
import "@fontsource/nunito/latin-900.css";
// Sign-painter display font for motif headers, the wordmark and fiesta banners only.
import "@fontsource/bungee/latin-400.css";
import "@fontsource/bungee/latin-ext-400.css";
import "./styles/hud.css";
import { GameController } from "./app/game-controller";
import { countVisit } from "./lib/analytics";

const worldRoot = document.getElementById("world");
const hudRoot = document.getElementById("hud");
if (!worldRoot || !hudRoot) throw new Error("index.html must contain #world and #hud");

countVisit();

const game = new GameController(worldRoot, hudRoot);
const hot = window.claude?.hot;
if (hot) hot.ready((data) => game.start(data));
else game.start(undefined);
