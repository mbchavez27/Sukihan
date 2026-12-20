import { describe, expect, it } from "vitest";
import { seededRng } from "@/lib/rng";
import { createGame, newBranch, openBranch, simulateDay, type GameState } from "@/features/simulation";

function starterGame(): GameState {
  const s = createGame("Test Kainan", "mnl");
  s.branches.push(newBranch(s, "mnl", "eatery", false));
  return s;
}

describe("simulateDay", () => {
  it("advances the calendar and books the day's profit into cash", () => {
    const s = starterGame();
    const before = s.cash;
    const ledger = simulateDay(s, seededRng(1));
    expect(s.day).toBe(1);
    expect(s.cash).toBeCloseTo(before + ledger.profit);
  });

  it("never serves more customers than the tightest capacity", () => {
    const s = starterGame();
    simulateDay(s, seededRng(2));
    const y = s.branches[0]?.yesterday;
    expect(y).toBeDefined();
    if (!y) return;
    expect(y.served).toBeLessThanOrEqual(Math.min(y.seatCapacity, y.cookCapacity, y.serverCapacity));
  });

  it("reports the server as the bottleneck for a fresh Manila carinderia", () => {
    const s = starterGame();
    simulateDay(s, seededRng(3));
    expect(s.branches[0]?.yesterday?.bottleneck).toBe("servers");
  });

  it("charges 25% more for food in an island group without a hub", () => {
    const withHub = createGame("A", "ceb");
    const noHub = createGame("B", "mnl");
    for (const s of [withHub, noHub]) s.branches.push(newBranch(s, "ceb", "eatery", false));
    simulateDay(withHub, seededRng(4));
    simulateDay(noHub, seededRng(4));
    const perCustomer = (s: GameState) => (s.branches[0]?.yesterday?.food ?? 0) / (s.branches[0]?.yesterday?.served ?? 1);
    expect(perCustomer(noHub) / perCustomer(withHub)).toBeCloseTo(1.25);
  });

  it("keeps a fully staffed, upgraded carinderia profitable", () => {
    const s = starterGame();
    const b = s.branches[0];
    if (!b) throw new Error("missing branch");
    Object.assign(b, { seatLevel: 5, cooks: 4, servers: 4, cleaners: 2 });
    const rng = seededRng(5);
    let total = 0;
    for (let i = 0; i < 30; i++) total += simulateDay(s, rng).profit;
    expect(total / 30).toBeGreaterThan(3000);
  });
});

describe("openBranch", () => {
  it("refuses formats that have not been researched", () => {
    const s = starterGame();
    expect(openBranch(s, "qc", "diner").ok).toBe(false);
  });
  it("refuses when cash is short and leaves cash untouched", () => {
    const s = starterGame();
    s.cash = 10;
    expect(openBranch(s, "qc", "eatery").ok).toBe(false);
    expect(s.cash).toBe(10);
  });
});
