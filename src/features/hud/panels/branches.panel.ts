import { FORMATS } from "@/features/game-data";
import { ROYALTY_RATE, branchLabel, type GameState } from "@/features/simulation";
import { peso } from "@/lib/format";
import { esc, panel } from "../components/html";

const BOTTLENECK_LABEL = { demand: "", seats: "Seats", counter: "Counter", cooks: "Cooks", servers: "Servers" } as const;

export function branchesPanel(s: GameState): string {
  if (!s.branches.length) return panel("Branches", `<p class="hint">No branches yet. Open one from Expand.</p>`);
  const rows = s.branches.toSorted((a, b) => (b.yesterday?.revenue ?? 0) - (a.yesterday?.revenue ?? 0)).map((b) => {
    const y = b.yesterday, earn = y ? (b.franchise ? y.revenue * ROYALTY_RATE : y.profit) : 0, limit = y ? BOTTLENECK_LABEL[y.bottleneck] : "";
    return `<button class="list-row" data-action="show-branch" data-branch="${b.id}">
      <span class="chip" style="--c:${FORMATS[b.format].color}">${FORMATS[b.format].short}</span>
      <span class="grow"><b>${esc(branchLabel(s, b))}</b><small>${b.rating.toFixed(1)}★ · ${y ? `${y.served}/${y.demand}` : "new"}${b.franchise ? " · franchise" : ""}${limit && !b.franchise ? ` · <span class="warn">${limit} full</span>` : ""}</small></span>
      <b class="${earn < 0 ? "bad" : "money"}">${y ? peso(earn) : ""}</b></button>`;
  }).join("");
  return panel("Branches", rows, `${s.branches.length} running · sorted by sales`);
}
