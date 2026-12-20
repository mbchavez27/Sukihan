import "./styles/hud.css";
import { GameController } from "./app/game-controller";

const worldRoot = document.getElementById("world");
const hudRoot = document.getElementById("hud");
if (!worldRoot || !hudRoot) throw new Error("index.html must contain #world and #hud");

const game = new GameController(worldRoot, hudRoot);
const hot = window.claude?.hot;
if (hot) hot.ready((data) => game.start(data));
else game.start(undefined);
