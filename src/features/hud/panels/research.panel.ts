import { TECHS, getTech } from "@/features/game-data";
import { researchStatus, type GameState } from "@/features/simulation";
import { peso } from "@/lib/format";
import { meter, panel, section } from "../components/html";

export function researchPanel(s: GameState): string {
  const cur = s.research.current;
  const active = cur ? section(`Researching: ${getTech(cur).name}`, `<div class="kv"><span>Progress</span>${meter(s.research.progress / getTech(cur).days, "accent")}<b>${getTech(cur).days - s.research.progress}d</b></div>`) : "";
  const list = TECHS.map((t) => {
    const status = researchStatus(s, t.id);
    const action = status === "done" ? '<span class="pill ok">Done</span>' : status === "active" ? '<span class="pill warn">Active</span>'
      : `<button class="btn primary" data-action="research" data-tech="${t.id}" ${status === "available" && !cur && s.cash >= t.cost ? "" : "disabled"}>${peso(t.cost)}<small>${t.days} days</small></button>`;
    return `<div class="list-row static ${status === "locked" ? "locked" : ""}"><span class="grow"><b>${t.name}</b><small>${t.description}${status === "locked" ? ` Needs ${t.requires.map((r) => getTech(r).name).join(", ")}.` : ""}</small></span>${action}</div>`;
  }).join("");
  return panel("Test kitchen", active + section("Research", list), "One project at a time");
}
