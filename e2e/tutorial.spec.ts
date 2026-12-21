import { expect, test, type Page } from "@playwright/test";

async function newGame(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "New game" }).click();
  await page.getByLabel("Name your restaurant").fill("Turo Test");
  await page.getByRole("button", { name: "Open the stall" }).click();
  await page.getByRole("button", { name: "Show me how" }).click();
}

const coach = (page: Page) => page.locator(".coach-bubble");

test("the tutorial walks a new player through the morning and their first table", async ({ page }) => {
  test.slow();
  await page.clock.install();
  await newGame(page);
  await expect(coach(page)).toContainText("Pick today's special");
  await page.getByRole("button", { name: /^Tapsilog/ }).click();
  await expect(coach(page)).toContainText("Palengke is cheaper");
  await coach(page).getByRole("button", { name: "Next" }).click();
  await expect(coach(page)).toContainText("Use my guess");
  await page.getByRole("button", { name: /^Use my guess/ }).click();
  await expect(coach(page)).toContainText("Open the doors");
  await page.getByRole("button", { name: "Open at 10 AM" }).click();

  // On the floor, each step waits for the real action.
  await expect(coach(page)).toContainText("Tap the group waiting");
  const group = page.getByRole("button", { name: /^Party of \d waiting/ }).first();
  for (let i = 0; i < 60 && !(await group.isVisible()); i++) await page.clock.runFor(200);
  await page.getByRole("button", { name: "Pause" }).click();
  await group.dispatchEvent("click");
  await expect(coach(page)).toContainText("Seat here");
  await page.getByRole("button", { name: /^Seat them at table/ }).first().dispatchEvent("click");
  await expect(coach(page)).toContainText("Tap Order");
});

test("skipping the tutorial hides it for good", async ({ page }) => {
  await newGame(page);
  await expect(coach(page)).toBeVisible();
  await page.getByRole("button", { name: "Skip tutorial" }).click();
  await expect(coach(page)).toBeHidden();
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("#hud-time")).toBeVisible();
  await expect(coach(page)).toBeHidden();
});

test("players who know how can skip it up front, and turn it back on from the menu", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New game" }).click();
  await page.getByLabel("Name your restaurant").fill("Alam Ko Na");
  await page.getByRole("button", { name: "Open the stall" }).click();
  await page.getByRole("button", { name: "I know how to play" }).click();
  await expect(page.getByRole("heading", { name: "Good morning!" })).toBeVisible();
  await expect(coach(page)).toBeHidden();
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  await page.getByRole("button", { name: "Main menu" }).click();
  const sw = page.getByRole("switch", { name: "Tutorial" });
  await expect(sw).toHaveAttribute("aria-checked", "false");
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "true");
});
