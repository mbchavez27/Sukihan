import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { moveLink, readMoveLink } from "@/features/move-home";
import { createGame, parseSave } from "@/features/restaurant";
import { playBot } from "../restaurant/playthrough";

const HOME = "https://sukihan.example.workers.dev";
const hashOf = (link: string) => new URL(link).hash;

describe("moving a restaurant to the new address", () => {
  it("carries a long game over unchanged, in a link short enough for any browser", async () => {
    const { state } = playBot(200);
    const link = await moveLink(HOME, state);
    expect(link.startsWith(`${HOME}/#move=`)).toBe(true);
    expect(link.length).toBeLessThan(16_000);
    expect(await readMoveLink(hashOf(link))).toEqual(parseSave(JSON.parse(JSON.stringify(state))));
  });

  it("keeps ñ, ₱ and emoji in the name", async () => {
    const link = await moveLink(HOME, createGame("Piña ₱ 🍚"));
    expect((await readMoveLink(hashOf(link)))?.brand).toBe("Piña ₱ 🍚");
  });

  it("refuses a link that was cut off", async () => {
    const link = await moveLink(HOME, createGame("Kain Tayo"));
    expect(await readMoveLink(hashOf(link).slice(0, -40))).toBeUndefined();
  });

  it.each([
    ["junk", "#move=%%%"],
    ["an ordinary link", "#about"],
    ["something that isn't a save", `#move=${gzipSync('{"cash":1}').toString("base64url")}`],
    ["one that unpacks into something huge", `#move=${gzipSync(" ".repeat(5_000_000)).toString("base64url")}`],
  ])("refuses %s", async (_, hash) => expect(await readMoveLink(hash)).toBeUndefined());
});
