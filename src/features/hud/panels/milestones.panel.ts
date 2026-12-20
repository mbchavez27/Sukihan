import { GOALS, type GameState } from "@/features/simulation";
import { peso } from "@/lib/format";
import { esc, panel, section, stat } from "../components/html";

export function milestonesPanel(s: GameState): string {
  const goals = GOALS.map((g) => {
    const done = s.goalsDone.includes(g.id);
    return `<div class="list-row static ${done ? "done" : ""}"><span class="grow"><b>${g.title}</b>${g.reward ? `<small>Reward ${peso(g.reward)}</small>` : ""}</span>${done ? '<span class="pill ok">Done</span>' : ""}</div>`;
  }).join("");
  const life = `<div class="stats">${stat(s.totals.customers.toLocaleString(), "customers")}${stat(peso(s.totals.revenue), "lifetime sales")}${stat(peso(s.bestDayProfit), "best day")}</div>`;
  const manage = `<button class="btn wide" data-action="new-game">Start a new company</button>`;
  return panel("Milestones", life + section("Goals", goals) + manage, `${esc(s.brand)} · day ${s.day}`);
}

export function newsPanel(s: GameState): string {
  const items = s.news.slice(0, 40).map((n) => `<div class="news ${n.tone}"><small>Day ${n.day}</small><p>${esc(n.text)}</p></div>`).join("");
  return panel("Chika feed", items || '<p class="hint">Nothing yet. The town is quiet.</p>', "What people are saying");
}
