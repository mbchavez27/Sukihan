import { CITIES, ISLAND_GROUPS, marketSize } from "@/features/game-data";
import { HUB_COST, SOCIAL_CAMPAIGN_COST, TV_CAMPAIGN_COST, citiesWithBranches, hasTech, homeGroup, islandGroupsWithBranches, type GameState } from "@/features/simulation";
import { peso, percent } from "@/lib/format";
import { panel, section, stat } from "../components/html";

export function expandPanel(s: GameState): string {
  const overview = `<div class="stats">${stat(`${citiesWithBranches(s)}/${CITIES.length}`, "cities")}${stat(String(s.branches.length), "branches")}${stat(`${islandGroupsWithBranches(s)}/3`, "island groups")}</div>
    <p class="hint">Tap a city on the map, or pick one below, to open a branch.</p>`;

  const cities = section("Markets", ISLAND_GROUPS.map((g) => `<p class="subhead">${g}</p>` + CITIES.filter((c) => c.group === g).map((c) => {
    const n = s.branches.filter((b) => b.city === c.id).length;
    return `<button class="list-row" data-action="focus-city" data-city="${c.id}">
      <span class="grow"><b>${c.name}</b><small>${marketSize(c)} market · ${percent(s.awareness[c.id] ?? 0)} know you</small></span>
      ${n ? `<span class="pill">${n}</span>` : ""}</button>`;
  }).join("")).join(""));

  const hubs = section("Supply hubs", ISLAND_GROUPS.map((g) => `<div class="list-row static"><span class="grow"><b>${g}</b>
    <small>${s.hubs[g] ? (g === homeGroup(s) ? "Home suppliers" : "Hub running · ₱3,000/day") : "No hub: food costs +25% here"}</small></span>
    ${s.hubs[g] ? '<span class="pill ok">Active</span>' : `<button class="btn" data-action="hub" data-group="${g}" ${s.cash >= HUB_COST ? "" : "disabled"}>${peso(HUB_COST)}</button>`}</div>`).join(""));

  const campaigns = section("Brand campaigns", `
    <div class="list-row static"><span class="grow"><b>Social media blitz</b><small>Big buzz where you operate, some in nearby cities.</small></span><button class="btn" data-action="social">${peso(SOCIAL_CAMPAIGN_COST)}</button></div>
    <div class="list-row static"><span class="grow"><b>National TV ad</b><small>+15% awareness in every city.${hasTech(s, "brand") ? "" : " Needs Brand Studio."}</small></span><button class="btn" data-action="tv" ${hasTech(s, "brand") ? "" : "disabled"}>${peso(TV_CAMPAIGN_COST)}</button></div>`);

  return panel("Expand", overview + hubs + campaigns + cities);
}
