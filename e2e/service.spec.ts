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
  await bubble.click();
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
