import { readFileSync } from "node:fs";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { PLAYERS_PER_WORKER, sessionToken } from "./players";

/** Scope: the real Worker and a local database. Google is a stand-in button, and signing in hands over a seeded session. */
const lateGame = JSON.parse(readFileSync(new URL("./fixtures/late-game.json", import.meta.url), "utf8")) as { brand: string; day: number };
const stall = (brand: string, day: number) => JSON.stringify({ ...lateGame, brand, day });

interface Player { readonly id: number; signIns: number }
let playersUsed = 0;
/** A player no other test uses. */
const newPlayer = (): Player => ({ id: test.info().workerIndex * PLAYERS_PER_WORKER + playersUsed++, signIns: 0 });

const PRETEND_GOOGLE = `window.google = { accounts: { id: {
  initialize(o) { this.done = o.callback; },
  renderButton(el) { const b = document.createElement("button"); b.textContent = "Sign in with Google"; b.onclick = () => this.done({ credential: "pretend" }); el.append(b); },
} } };`;

/** A fresh browser: nothing stored, and signing in as this player. */
async function openDevice(browser: Browser, player: Player, save?: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.route("https://accounts.google.com/gsi/client", (route) => route.fulfill({ contentType: "text/javascript", body: PRETEND_GOOGLE }));
  await page.route("**/api/auth/google", async (route) => {
    await page.context().addCookies([{ name: "__Host-sukihan", value: sessionToken(player.id, player.signIns++), url: "https://localhost:4173", secure: true, httpOnly: true, sameSite: "Lax" }]);
    await route.fulfill({ json: {} });
  });
  // These tests are about saves, not looks, and some draw two devices at once.
  await page.addInitScript(() => localStorage.setItem("sukihan-graphics-v1", JSON.stringify({ choice: "low" })));
  await page.goto("/");
  if (save) {
    await page.evaluate((s) => localStorage.setItem("sukihan-v3", s), save);
    await page.reload();
  }
  return page;
}

async function signIn(page: Page) {
  await page.getByRole("button", { name: "Cloud save Off" }).click();
  await page.getByRole("button", { name: "Sign in with Google" }).click();
}

const cloudNote = (page: Page) => page.locator("#menu-cloud small");
const localSave = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("sukihan-v3") ?? "null") as { brand: string; day: number } | null);

test("a guest plays from this device only, and nothing is uploaded", async ({ page }) => {
  const changes: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/api/") && r.method() !== "GET") changes.push(r.url()); });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Cloud save Off" })).toBeVisible();
  await page.getByRole("button", { name: "New game" }).click();
  await page.getByLabel("Name your restaurant").fill("Bisita");
  await page.getByRole("button", { name: "Open the stall" }).click();
  await page.getByRole("button", { name: "I know how to play" }).click();
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  await page.reload();
  await expect(page.locator(".menu-card .menu-save").first()).toHaveText("Bisita · Day 1");
  expect(changes).toEqual([]);
});

test("without a server the game still plays, with no sign-in button", async ({ page }) => {
  await page.route("**/api/**", (route) => route.fulfill({ status: 404, body: "Not found" }));
  const asked = page.waitForResponse("**/api/me");
  await page.goto("/");
  await asked;
  await expect(page.getByRole("button", { name: "New game" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cloud save Off" })).toHaveCount(0);
});

test("the policy reads the same in the game and on its own page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Cloud save Off" }).click();
  await page.getByRole("button", { name: "What we save" }).click();
  await expect(page.getByRole("dialog").last()).toContainText("your name, email or password");
  await expect(page.getByRole("button", { name: "Delete my cloud data" })).toHaveCount(0);
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "What we save" })).toBeVisible();
  await page.getByRole("link", { name: "Play Sukihan" }).click();
  await expect(page.getByRole("button", { name: "New game" })).toBeVisible();
});

test("signing in backs up this device, and a second device picks it up", async ({ browser }) => {
  const player = newPlayer();
  const phone = await openDevice(browser, player, stall("Lutong Bahay", 40));
  await signIn(phone);
  await expect(cloudNote(phone)).toHaveText("Day 41");

  const laptop = await openDevice(browser, player);
  await signIn(laptop);
  await expect(laptop.locator(".menu-card .menu-save").first()).toContainText("Lutong Bahay · Day 41");
  await laptop.getByRole("button", { name: "Continue" }).click();
  await expect(laptop.locator("#hud-brand")).toHaveText("Lutong Bahay");
});

test("two different saves: the player picks, and the other one can be brought back", async ({ browser }) => {
  const player = newPlayer();
  const phone = await openDevice(browser, player, stall("Sa Ulap", 40));
  await signIn(phone);
  await expect(cloudNote(phone)).toHaveText("Day 41");

  const laptop = await openDevice(browser, player, stall("Dito Lang", 12));
  await signIn(laptop);
  await expect(laptop.getByRole("heading", { name: "Which restaurant?" })).toBeVisible();
  await laptop.getByRole("button", { name: "This device: Dito Lang, day 13" }).click();
  await expect(cloudNote(laptop)).toHaveText("Day 13");

  await laptop.getByRole("button", { name: "Cloud save" }).click();
  await laptop.getByRole("button", { name: "What we save" }).click();
  await laptop.getByRole("button", { name: "Older saves" }).click();
  await laptop.getByRole("button", { name: /^Sa Ulap, day 41/ }).click();
  await expect(laptop.locator(".menu-card .menu-save").first()).toContainText("Sa Ulap · Day 41");
});

test("signing out takes the restaurant off a shared computer, and signing in brings it back", async ({ browser }) => {
  const page = await openDevice(browser, newPlayer(), stall("Computer Shop", 20));
  await signIn(page);
  await expect(cloudNote(page)).toHaveText("Day 21");
  await page.getByRole("button", { name: "Cloud save" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Cloud save Off" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue" })).toHaveCount(0);
  expect(await localSave(page)).toBeNull();

  await signIn(page);
  await expect(page.locator(".menu-card .menu-save").first()).toContainText("Computer Shop · Day 21");
});

test("when the cloud is down, signing out is refused and the save stays", async ({ browser }) => {
  const page = await openDevice(browser, newPlayer(), stall("Brownout", 20));
  await signIn(page);
  await expect(cloudNote(page)).toHaveText("Day 21");
  await page.route("**/api/save", (route) => route.fulfill({ status: 503, body: "{}" }));
  await page.getByRole("button", { name: "Cloud save" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByText("you're still signed in")).toBeVisible();
  expect((await localSave(page))?.brand).toBe("Brownout");
});

test("deleting cloud data signs out and keeps the restaurant here", async ({ browser }) => {
  const player = newPlayer();
  const page = await openDevice(browser, player, stall("Paalam", 20));
  await signIn(page);
  await expect(cloudNote(page)).toHaveText("Day 21");
  await page.getByRole("button", { name: "Cloud save" }).click();
  await page.getByRole("button", { name: "What we save" }).click();
  await page.getByRole("button", { name: "Delete my cloud data" }).click();
  await page.getByRole("button", { name: "Delete for good" }).click();
  await expect(page.getByRole("button", { name: "Cloud save Off" })).toBeVisible();
  expect((await localSave(page))?.brand).toBe("Paalam");

  // The old session opens nothing anymore.
  await page.context().addCookies([{ name: "__Host-sukihan", value: sessionToken(player.id, 0), url: "https://localhost:4173", secure: true }]);
  expect(await page.evaluate(async () => (await fetch("/api/save")).status)).toBe(401);
});

test("a finished day uploads every other day, not every day", async ({ browser }) => {
  test.slow();
  const page = await openDevice(browser, newPlayer(), stall("Tuwing Ikalawa", 20));
  await signIn(page);
  await expect(cloudNote(page)).toHaveText("Day 21");
  let uploads = 0;
  page.on("request", (r) => { if (r.method() === "PUT") uploads++; });
  await page.clock.install();
  await page.reload();
  // Summaries off and automatic mornings leave only the deals card between days.
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("sukihan-v3") ?? "{}") as Record<string, unknown>;
    localStorage.setItem("sukihan-v3", JSON.stringify({ ...s, skipSummaries: true, autoPrep: true, speed: 2, cash: 5_000_000 }));
  });
  await page.reload();
  await page.getByRole("button", { name: "Continue" }).click();
  const deals = page.getByRole("heading", { name: "Pili ka ng isa" });
  const finishDay = async () => {
    for (let i = 0; i < 80 && !(await deals.isVisible()); i++) await page.clock.runFor(500);
    await expect(deals).toBeVisible();
  };
  await finishDay();
  expect((await localSave(page))?.day).toBe(21);
  expect(uploads).toBe(0);
  await page.locator(".dialog-actions button").last().click();
  await finishDay();
  await expect.poll(() => uploads).toBe(1);
});
