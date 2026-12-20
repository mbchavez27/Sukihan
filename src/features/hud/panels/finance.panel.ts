import { LOAN_STEP, companyValuation, creditLimit, type GameState } from "@/features/simulation";
import { peso } from "@/lib/format";
import { panel, section, stat } from "../components/html";

export function financePanel(s: GameState): string {
  const L = s.lastLedger;
  let body = `<div class="stats">${stat(peso(s.cash), "cash", "money")}${stat(peso(companyValuation(s)), `company value · you own ${Math.round(s.equity * 100)}%`)}</div>`;
  body += section("Last 60 days", `<canvas class="chart" id="finance-chart" aria-label="Revenue and profit over the last 60 days"></canvas><p class="hint"><span class="swatch money"></span>profit <span class="swatch accent"></span>revenue</p>`);
  if (L) {
    const rows: Array<[string, number]> = [["Sales", L.revenue], ["Franchise royalties", L.royalties], ["Food", -L.food], ["Wages", -L.wages], ["Rent", -L.rent], ["Utilities", -L.utilities], ["Delivery fees", -L.fees], ["Marketing", -L.marketing], ["HQ overhead", -L.hq], ["Hub upkeep", -L.hubs], ["Interest", -L.interest]];
    body += section("Yesterday", rows.filter(([, v]) => Math.round(v) !== 0).map(([k, v]) => `<div class="ledger"><span>${k}</span><b class="${v < 0 ? "bad" : "money"}">${peso(v)}</b></div>`).join("")
      + `<div class="ledger total"><span>Profit</span><b class="${L.profit < 0 ? "bad" : "money"}">${peso(L.profit)}</b></div><p class="hint">${L.customers.toLocaleString()} customers served</p>`);
  }
  body += section("Bank", `<div class="ledger"><span>Loan</span><b>${peso(s.loan)}</b></div><div class="ledger"><span>Credit limit</span><b>${peso(creditLimit(s))}</b></div>
    <p class="hint">18% a year, charged daily. Below zero cash costs 36% a year. At −₱1M you go bankrupt.</p>
    <div class="row-2"><button class="btn primary" data-action="borrow">Borrow ${peso(LOAN_STEP)}</button><button class="btn" data-action="repay" ${s.loan ? "" : "disabled"}>Repay ${peso(LOAN_STEP)}</button></div>`);
  return panel("Finances", body);
}
