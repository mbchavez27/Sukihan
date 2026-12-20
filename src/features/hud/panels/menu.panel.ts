import { DISHES, INGREDIENT_TIERS, MAX_MENU_SIZE, getCity, idealPlatePrice } from "@/features/game-data";
import { BASE_DAILY_WAGE, menuStats, valueVerdict, type GameState } from "@/features/simulation";
import { peso } from "@/lib/format";
import { panel, section } from "../components/html";

export function priceSummary(s: GameState): string {
  const plate = menuStats(s.menu).averagePrice * s.priceFactor, home = getCity(s.home);
  return `${Math.round(s.priceFactor * 100)}% · avg plate ${peso(plate)} · ${valueVerdict(plate, idealPlatePrice(home))} in ${home.name}`;
}
export const wageSummary = (s: GameState): string => `${Math.round(s.wageFactor * 100)}% · ${peso(BASE_DAILY_WAGE * s.wageFactor)}/day base`;

export function menuPanel(s: GameState): string {
  const m = menuStats(s.menu);
  const dishes = section(`Dishes ${s.menu.length}/${MAX_MENU_SIZE}`, `<p class="hint">More dishes raise appeal; past 4 the kitchen slows a little. Appeal now ${m.appeal.toFixed(2)}.</p>` + DISHES.map((d) => {
    const unlocked = s.unlockedDishes.includes(d.id), on = s.menu.includes(d.id);
    return `<div class="list-row static ${unlocked ? "" : "locked"}"><span class="grow"><b>${d.name}</b><small>${peso(d.price)} · costs ${peso(d.cost)} · appeal ${d.appeal}</small></span>
      ${unlocked ? `<button class="btn ${on ? "primary" : ""}" data-action="dish" data-dish="${d.id}" aria-pressed="${on}">${on ? "On menu" : "Add"}</button>` : '<span class="pill">Locked</span>'}</div>`;
  }).join(""));
  const pricing = section("Prices", `<label class="slider"><span class="sr-only">Price level</span><input type="range" id="price-input" data-input="price" min="60" max="180" step="5" value="${Math.round(s.priceFactor * 100)}"></label>
    <p class="hint" id="price-summary">${priceSummary(s)}</p><p class="hint">Applies everywhere. Formats multiply plate prices: Diner ×1.7, Fine Dining ×4.</p>`);
  const tiers = section("Ingredients", `<div class="segmented">${Object.entries(INGREDIENT_TIERS).map(([k, t]) => `<button data-action="tier" data-tier="${k}" aria-pressed="${s.tier === k}">${t.name}<small>${Math.round(t.costFactor * 100)}% cost</small></button>`).join("")}</div><p class="hint">Better ingredients raise food scores. Fine Dining expects Premium.</p>`);
  const wages = section("Wages", `<label class="slider"><span class="sr-only">Wage level</span><input type="range" id="wage-input" data-input="wage" min="80" max="150" step="5" value="${Math.round(s.wageFactor * 100)}"></label><p class="hint" id="wage-summary">${wageSummary(s)}</p><p class="hint">Higher pay keeps morale up and staff from quitting.</p>`);
  return panel("Menu & pricing", pricing + tiers + wages + dishes);
}
