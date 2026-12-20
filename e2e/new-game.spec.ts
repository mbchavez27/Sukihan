import { expect, test, type Page } from "@playwright/test";

async function openStall(page: Page, name = "Lutong Bahay") {
  await page.goto("/");
  await page.getByLabel("Name your restaurant").fill(name);
  await page.getByRole("button", { name: "Open the stall" }).click();
  await page.getByRole("button", { name: "Open for business" }).click();
}

test("a new player sees their stall, the first goal and can buy a table", async ({ page }) => {
  await openStall(page);
  await expect(page.locator("#hud-brand")).toHaveText("Lutong Bahay");
  await expect(page.locator("#hud-goal")).toContainText("Serve 30 customers");

  await page.getByRole("button", { name: "Shop" }).click();
  await page.getByRole("button", { name: "₱2,500" }).click();
  await expect(page.getByText("Add a table: done!")).toBeVisible();
  await expect(page.getByText("3 / 3")).toBeVisible();
});

test("a business day ends with a summary and a tip", async ({ page }) => {
  test.slow(); // WebGL under software rendering makes fake-clock frames expensive in CI.
  await page.clock.install();
  await openStall(page);
  await page.getByRole("button", { name: "Fast" }).click();
  await page.clock.runFor(8_000);
  await expect(page.getByRole("heading", { name: "Day 1 done!" })).toBeVisible();
  await expect(page.getByText("Tip:")).toBeVisible();
  await page.getByRole("button", { name: "Open tomorrow" }).click();
  await expect(page.locator("#hud-brand")).toBeVisible();
});
