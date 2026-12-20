import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// A busy fine-dining restaurant, so the lunch rush brings plenty of requests.
const lateGame = readFileSync(new URL("./fixtures/late-game.json", import.meta.url), "utf8");

test("requests pop up during the rush and tapping one handles it", async ({ page }) => {
  test.slow();
  await page.clock.install();
  await page.addInitScript((save) => localStorage.setItem("kainan-tycoon-v3", save), lateGame);
  await page.goto("/");
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  await page.clock.runFor(7_000);
  const bubble = page.locator(".req-bubble").first();
  await expect(bubble).toBeVisible();
  await bubble.dispatchEvent("click");
  await expect(page.locator(".toast.good").first()).toBeVisible();
});

test("the kitchen sheet lets you give a chef a day off", async ({ page }) => {
  await page.addInitScript((save) => localStorage.setItem("kainan-tycoon-v3", save), lateGame);
  await page.goto("/");
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Kitchen", exact: true }).click();
  await page.getByRole("region", { name: "Kitchen" }).getByRole("button", { name: "Day off" }).first().click();
  await expect(page.locator(".toast", { hasText: "gets tomorrow off" })).toBeVisible();
});

test("you can seat a waiting group at a free table", async ({ page }) => {
  test.slow();
  await page.clock.install();
  await page.goto("/");
  await page.getByLabel("Name your restaurant").fill("Host Test");
  await page.getByRole("button", { name: "Open the stall" }).click();
  await page.getByRole("button", { name: "Open for business" }).click();
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  const group = page.getByRole("button", { name: /^Party of \d waiting/ }).first();
  // A new stall is quiet, so step the clock until the first group walks up.
  for (let i = 0; i < 20 && !(await group.isVisible()); i++) await page.clock.runFor(500);
  await page.getByRole("button", { name: "Pause" }).click();
  // Tags and markers bob and can sit under other bubbles, so the click goes straight to the button.
  await group.dispatchEvent("click");
  const seat = page.getByRole("button", { name: /^Seat them at table/ }).first();
  await expect(seat).toBeVisible();
  await seat.dispatchEvent("click");
  await expect(page.getByRole("button", { name: /^Seat them at table/ })).toHaveCount(0);
});
