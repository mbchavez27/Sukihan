import { FORMATS, LOCAL_MARKETING, getCity, isDeliveryOnly } from "@/features/game-data";
import { MANAGER_DAILY_PAY, MAX_LEVEL, ROYALTY_RATE, branchLabel, seatCapacity, seatCount, upgradeCost, wagePerStaff, type Branch, type BranchDay, type GameState, type StaffRole } from "@/features/simulation";
import { peso, percent } from "@/lib/format";
import { meter, panel, section, stars, stat } from "../components/html";

const BOTTLENECK_TEXT = { demand: "Not enough customers", seats: "Seats are full", counter: "Counter is maxed", cooks: "Kitchen can't keep up", servers: "Servers are swamped" } as const;

function capacityRows(b: Branch, y: BranchDay): string {
  const f = FORMATS[b.format];
  const rows: Array<[string, number, boolean]> = [
    [f.layout === "counter" ? "Counter" : "Seats", y.seatCapacity, y.bottleneck === "seats" || y.bottleneck === "counter"],
    ["Cooks", y.cookCapacity, y.bottleneck === "cooks"],
  ];
  if (!isDeliveryOnly(f)) rows.push(["Servers", y.serverCapacity, y.bottleneck === "servers"]);
  const top = Math.max(y.demand, ...rows.map((r) => r[1]), 1);
  return rows.map(([label, cap, limiting]) => `<div class="kv"><span>${label}</span>${meter(cap / top, limiting ? "warn" : "accent")}<b>${Math.floor(cap)}</b></div>`).join("")
    + `<div class="kv"><span>Demand</span>${meter(y.demand / top, "money")}<b>${y.demand}</b></div>`;
}

function staffRows(s: GameState, b: Branch): string {
  const f = FORMATS[b.format];
  const roles: Array<[StaffRole, string, number | undefined]> = [["cooks", "Cooks", b.cookSkill], ["servers", "Servers", b.serverSkill], ["cleaners", "Cleaners", undefined]];
  return roles.filter(([r]) => !(r === "servers" && isDeliveryOnly(f))).map(([role, label, skill]) => `
    <div class="list-row static"><span class="grow"><b>${label}</b><small>${skill !== undefined ? `skill ${percent(skill)} · ` : ""}${peso(wagePerStaff(s, b))}/day each</small></span>
      <span class="stepper"><button data-action="fire" data-role="${role}" aria-label="Let go one ${label.toLowerCase().slice(0, -1)}">−</button><b>${b[role]}</b><button data-action="hire" data-role="${role}" aria-label="Hire one ${label.toLowerCase().slice(0, -1)}">+</button></span></div>`).join("");
}

export function branchPanel(s: GameState, b: Branch): string {
  const f = FORMATS[b.format], y = b.yesterday, city = getCity(b.city);
  const earn = y ? (b.franchise ? y.revenue * ROYALTY_RATE : y.profit) : 0;
  let body = `<div class="diorama-slot" id="diorama-slot"></div><p class="hint diorama-hint">Drag to turn · pinch or scroll to zoom</p>
    <div class="stats">${stat(y ? `${y.served}/${y.demand}` : "—", "served / wanted")}${stat(y ? BOTTLENECK_TEXT[y.bottleneck] : "Opening soon", "limit", y && y.bottleneck !== "demand" ? "warn" : "")}
    ${stat(b.rating.toFixed(2), stars(b.rating))}${stat(y ? peso(earn) : "—", b.franchise ? "your royalty" : "profit yesterday", earn < 0 ? "bad" : "money")}</div>`;

  if (y) {
    body += section("Daily capacity", capacityRows(b, y));
    body += section(`Satisfaction ${y.satisfaction.toFixed(1)}/5`, Object.entries(y.scores).map(([k, v]) => `<div class="kv"><span>${k[0]?.toUpperCase()}${k.slice(1)}</span>${meter(v)}<b>${Math.round(v * 100)}</b></div>`).join("")
      + `<p class="hint">Average bill ${peso(y.ticket)} in ${city.name}.</p>`);
  }
  if (b.franchise) {
    body += `<p class="hint">A partner runs this branch with your menu and prices. You earn 8% of its sales.</p><button class="btn wide" data-action="close-branch">End franchise</button>`;
    return panel(branchLabel(s, b), body, `${f.name} · franchise`);
  }

  body += section("Staff", staffRows(s, b) + `
    <div class="kv"><span>Morale</span>${meter(b.morale)}<b>${Math.round(b.morale * 100)}</b></div>
    <div class="kv"><span>Cleanliness</span>${meter(b.cleanliness)}<b>${Math.round(b.cleanliness * 100)}</b></div>
    <div class="list-row static"><span class="grow"><b>Branch manager</b><small>${peso(MANAGER_DAILY_PAY)}/day. Hires and lets go daily to match demand.</small></span>
      <button class="btn ${b.manager ? "primary" : ""}" data-action="manager" aria-pressed="${b.manager}">${b.manager ? "On" : "Hire"}</button></div>
    <p class="hint">Hiring costs ₱2,000, letting go ₱3,000. Pay and workload drive morale.</p>`);

  const upgrade = (kind: "seat" | "kitchen", label: string, detail: string) => {
    const level = kind === "seat" ? b.seatLevel : b.kitchenLevel;
    return `<div class="list-row static"><span class="grow"><b>${label} Lv ${level}/${MAX_LEVEL}</b><small>${detail}</small></span>
      ${level < MAX_LEVEL ? `<button class="btn primary" data-action="upgrade" data-kind="${kind}" ${s.cash >= upgradeCost(b, kind) ? "" : "disabled"}>${peso(upgradeCost(b, kind))}</button>` : '<span class="pill ok">Max</span>'}</div>`;
  };
  body += section("Upgrades", upgrade("seat", f.layout === "counter" ? "Counter" : "Seating", f.layout === "counter" ? `${Math.round(seatCapacity(b))} orders a day` : `${seatCount(b)} seats`) + upgrade("kitchen", "Kitchen", "+25% cook speed per level"));
  body += section("Local marketing", `<div class="segmented">${LOCAL_MARKETING.map((m, i) => `<button data-action="marketing" data-level="${i}" aria-pressed="${b.marketing === i}">${m.name}<small>${m.dailyCost ? `${peso(m.dailyCost)}/d` : "free"}</small></button>`).join("")}</div>`);
  body += `<button class="btn wide danger" data-action="close-branch">Close this branch</button>`;
  return panel(branchLabel(s, b), body, `${f.name} · open since day ${b.openedDay}`);
}
