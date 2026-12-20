import { FORMATS, FORMAT_IDS, getCity, getTech, idealPlatePrice, marketSize, type CityId } from "@/features/game-data";
import { FRANCHISE_MIN_AWARENESS, branchLabel, canBuildFormat, hasTech, openingCost, type GameState } from "@/features/simulation";
import { peso, percent } from "@/lib/format";
import { esc, meter, panel, section, stars, stat } from "../components/html";

export function cityPanel(s: GameState, id: CityId): string {
  const c = getCity(id), awareness = s.awareness[id] ?? 0;
  const here = s.branches.filter((b) => b.city === id);
  const rivalry = Math.min(0.95, c.competition + (s.competitionBonus[id] ?? 0));

  const overview = `<div class="stats">${stat(`${(c.population / 1000).toFixed(2)}M`, `${marketSize(c)} market`)}${stat(peso(idealPlatePrice(c)), "fair plate price")}
    ${stat(`×${c.rentLevel.toFixed(1)}`, "rent level")}${stat(percent(rivalry), "competition")}</div>
    <div class="kv"><span>Brand awareness</span>${meter(awareness, "accent")}<b>${percent(awareness)}</b></div>
    ${s.hubs[c.group] ? "" : `<p class="warn-text">No ${c.group} supply hub: food costs 25% more here.</p>`}`;

  const branches = here.length ? section("Your branches here", here.map((b) => `
    <button class="list-row" data-action="show-branch" data-branch="${b.id}">
      <span class="chip" style="--c:${FORMATS[b.format].color}">${FORMATS[b.format].short}</span>
      <span class="grow"><b>${esc(branchLabel(s, b))} · ${FORMATS[b.format].name}</b><small>${stars(b.rating)} ${b.franchise ? "franchise" : `${b.yesterday?.served ?? 0} served`}</small></span>
      <b class="${(b.yesterday?.profit ?? 0) < 0 && !b.franchise ? "bad" : "money"}">${b.yesterday && !b.franchise ? peso(b.yesterday.profit) : ""}</b>
    </button>`).join("")) : "";

  const franchiseReady = hasTech(s, "franchise") && awareness >= FRANCHISE_MIN_AWARENESS;
  const build = section("Build here", FORMAT_IDS.map((fid) => {
    const f = FORMATS[fid], unlocked = canBuildFormat(s, fid), cost = openingCost(fid, id);
    return `<div class="list-row static">
      <span class="chip" style="--c:${f.color}">${f.short}</span>
      <span class="grow"><b>${f.name}</b><small>${unlocked ? f.blurb : `Research ${getTech(f.requires ?? "diner").name} first`}</small></span>
      <span class="col"><button class="btn primary" data-action="open-branch" data-city="${id}" data-format="${fid}" ${unlocked && s.cash >= cost ? "" : "disabled"}>${peso(cost)}</button>
      ${unlocked && hasTech(s, "franchise") ? `<button class="btn" data-action="franchise" data-city="${id}" data-format="${fid}" ${franchiseReady ? "" : "disabled"}>Franchise</button>` : ""}</span>
    </div>`;
  }).join("") + (hasTech(s, "franchise") && !franchiseReady ? `<p class="hint">Franchising needs ${percent(FRANCHISE_MIN_AWARENESS)} awareness here.</p>` : ""));

  return panel(c.name, overview + branches + build, `${c.group} · ${here.length} branch${here.length === 1 ? "" : "es"}`);
}
