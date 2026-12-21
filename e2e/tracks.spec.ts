import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// A big restaurant with one Golden Spoon and five branches, ready for the next inspector visit.
const lateGame = readFileSync(new URL("./fixtures/late-game.json", import.meta.url), "utf8");

test.beforeEach(async ({ page }) => {
  await page.addInitScript((save) => localStorage.setItem("sukihan-v3", save), lateGame);
  await page.goto("/");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  await page.getByRole("button", { name: "Pause" }).click();
});

test("the Spoons sheet shows the bars and lets you invite the inspector", async ({ page }) => {
  await page.getByRole("button", { name: "Negosyo" }).click();
  await page.getByRole("tab", { name: "Spoons" }).click();
  await expect(page.getByRole("region", { name: "Golden Spoons" })).toContainText("Golden Spoon #2");
  await page.getByRole("button", { name: "Invite the inspector" }).click();
  await expect(page.locator(".toast", { hasText: "A secret inspector will eat here tomorrow" })).toBeVisible();
});

test("the map opens and a new branch can be opened in Luzon", async ({ page }) => {
  await page.getByRole("button", { name: "Negosyo" }).click();
  await page.getByRole("tab", { name: "Mapa" }).click();
  await expect(page.getByRole("region", { name: "Franchise" })).toBeVisible();
  await page.getByRole("button", { name: "Dagupan: can open a branch" }).click();
  await page.getByRole("button", { name: /Open a branch/ }).click();
  await expect(page.locator(".toast", { hasText: "Opened in Dagupan!" })).toBeVisible();
  await page.getByRole("button", { name: "Back to your restaurant" }).click();
  await expect(page.getByRole("button", { name: "Negosyo" })).toBeVisible();
});
