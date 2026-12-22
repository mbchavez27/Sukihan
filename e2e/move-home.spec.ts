import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { expect, test, type Page } from "@playwright/test";

/** Scope: the build points at localhost as the new address, so the same server opened as 127.0.0.1 is the old one. */
const OLD = "http://127.0.0.1:4173/";
const NEW = "http://localhost:4173/";
const lateGame = JSON.parse(readFileSync(new URL("./fixtures/late-game.json", import.meta.url), "utf8")) as Record<string, unknown>;

async function keepSave(page: Page, address: string, brand: string) {
  await page.goto(address);
  await page.evaluate((s) => localStorage.setItem("sukihan-v3", s), JSON.stringify({ ...lateGame, brand, day: 40 }));
}
const brandAt = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem("sukihan-v3") ?? "{}") as { brand?: string }).brand);
const menuSave = (page: Page) => page.locator(".menu-card .menu-save").first();

test("a player at the old address moves their restaurant in one tap, and the old copy stays", async ({ page }) => {
  await keepSave(page, OLD, "Lipat Bahay");
  await page.reload();
  await page.getByRole("button", { name: "Move my restaurant" }).click();
  await expect(menuSave(page)).toContainText("Lipat Bahay · Day 41");
  await expect(page).toHaveURL(NEW);
  await page.reload();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("#hud-brand")).toHaveText("Lipat Bahay");

  await page.goto(OLD);
  expect(await brandAt(page)).toBe("Lipat Bahay");
});

test("a restaurant already at the new address is never replaced without asking", async ({ page }) => {
  await keepSave(page, NEW, "Nauna Dito");
  await keepSave(page, OLD, "Bagong Lipat");
  await page.reload();
  await page.getByRole("button", { name: "Move my restaurant" }).click();
  await page.getByRole("button", { name: "Keep: Nauna Dito, day 41" }).click();
  await expect(menuSave(page)).toContainText("Nauna Dito");
  expect(await brandAt(page)).toBe("Nauna Dito");
});

test("players can stay at the old address and move later from the menu", async ({ page }) => {
  await keepSave(page, OLD, "Mamaya Na");
  await page.reload();
  await page.getByRole("button", { name: "Not now" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  await page.getByRole("button", { name: "Main menu" }).click();
  await page.getByRole("button", { name: "Move to the new Sukihan" }).click();
  await expect(menuSave(page)).toContainText("Mamaya Na · Day 41");
});

test("a broken move link says so and changes nothing", async ({ page }) => {
  await page.goto(`${NEW}#move=broken`);
  await expect(page.getByText("still at the old address")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue" })).toHaveCount(0);
});

test("a move link can't smuggle code in as the restaurant's name", async ({ page }) => {
  let ran = false;
  page.on("dialog", (d) => { ran = true; void d.dismiss(); });
  const brand = "<img src=x onerror=alert(1)>";
  const link = `#move=${gzipSync(JSON.stringify({ ...lateGame, brand })).toString("base64url")}`;
  await page.goto(NEW + link);
  await expect(menuSave(page)).toContainText(brand);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  await expect(page.locator("#hud-brand")).toHaveText(brand);
  expect(ran).toBe(false);
});

test("the browser rules are on and the game breaks none of them", async ({ page }) => {
  const broken: string[] = [];
  page.on("console", (m) => { if (m.text().includes("Content Security Policy")) broken.push(m.text()); });
  const response = await page.goto(NEW);
  expect(response?.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  await keepSave(page, NEW, "Ligtas");
  await page.reload();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  await page.getByRole("button", { name: "Negosyo" }).click();
  await page.getByRole("tab", { name: "Mapa" }).click();
  await expect(page.getByRole("region", { name: "Franchise" })).toBeVisible();
  await expect(page.locator("#hud-brand")).toHaveText("Ligtas");
  expect(broken).toEqual([]);
});
