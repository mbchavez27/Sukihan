// The policy on its own page, in the same paper card as in the game.
import "@fontsource/nunito/latin-600.css";
import "@fontsource/nunito/latin-800.css";
import "@fontsource/bungee/latin-400.css";
import "./styles/hud.css";
import { POLICY } from "./features/cloud-save/policy";

const page = document.getElementById("policy");
if (!page) throw new Error("privacy.html must contain #policy");
page.innerHTML = `<div class="dialog">${POLICY}<div class="dialog-actions"><a class="btn primary big" href="./">Play Sukihan</a></div></div>`;
