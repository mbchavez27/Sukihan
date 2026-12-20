import { expect, test } from "@playwright/test";

test("a new company starts with one carinderia and can open the Expand panel", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Restaurant name").fill("Lutong Bahay");
  await page.getByRole("button", { name: "Open for business" }).click();
  await page.getByRole("button", { name: "Let's cook" }).click();

  await expect(page.getByText("Lutong Bahay")).toBeVisible();
  await page.getByRole("button", { name: "Expand" }).click();
  await expect(page.getByRole("region", { name: "Expand" })).toBeVisible();
});

test("the calendar runs while playing and stops when paused", async ({ page }) => {
  test.slow(); // WebGL under software rendering makes fake-clock frames expensive in CI.
  await page.clock.install();
  await page.goto("/");
  await page.getByRole("button", { name: "Open for business" }).click();
  await page.getByRole("button", { name: "Let's cook" }).click();
  const date = page.locator("#hud-date");

  await page.getByRole("button", { name: "Fastest" }).click();
  const start = await date.textContent();
  await page.clock.runFor(1_000);
  await expect(date).not.toHaveText(start ?? "");

  await page.getByRole("button", { name: "Pause" }).click();
  const paused = await date.textContent();
  await page.clock.runFor(1_000);
  await expect(date).toHaveText(paused ?? "");
});
