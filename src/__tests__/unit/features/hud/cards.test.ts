import { describe, expect, it } from "vitest";
import { createGame, lossOf, type GameState } from "@/features/restaurant";
import { actOneCard, gameOverCard, trophyCard } from "@/features/hud";

const CODE = "<img src=x onerror=alert(1)>";

const bankrupt: GameState = { ...createGame(CODE), debtDays: 99 };
const loss = lossOf(bankrupt);

describe("cards that show the restaurant's name", () => {
  it.each([
    ["trophy", trophyCard({ title: "Sikat", line: "Well done" }, CODE, 3)],
    ["Act 1", actOneCard(CODE, 3)],
    ["game over", gameOverCard(bankrupt, loss?.title ?? "", loss?.line ?? "")],
  ])("the %s card shows code in the name as plain text", (_, html) => {
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });
});
