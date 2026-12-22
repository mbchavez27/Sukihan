import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const lateGame = readFileSync(new URL("./fixtures/late-game.json", import.meta.url), "utf8");

test("the graphics choice is on the title screen and survives a reload and a new game", async ({ page }) => {
  await page.goto("/?perf");
  await expect(page.getByRole("radio", { name: "Auto" })).toBeChecked();
  await expect(page.locator("#graphics-now")).toHaveText(/^Auto \((Low|Medium|High)\)$/);
  await page.getByRole("radio", { name: "Low" }).check();
  await expect(page.locator("#graphics-now")).toHaveText("Low");
  await page.reload();
  await expect(page.getByRole("radio", { name: "Low" })).toBeChecked();

  await page.getByRole("button", { name: "New game" }).click();
  await page.getByLabel("Name your restaurant").fill("Graphics Test");
  await page.getByRole("button", { name: "Open the stall" }).click();
  await page.getByRole("button", { name: "I know how to play" }).click();
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  await expect(page.locator("#perf")).toHaveAttribute("data-quality", "low");
  await page.getByRole("button", { name: "Main menu" }).click();
  await expect(page.getByRole("radio", { name: "Low" })).toBeChecked();
});

test("arrow keys move between graphics levels", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "Low" }).check();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Medium" })).toBeChecked();
  await expect(page.locator("#graphics-now")).toHaveText("Medium");
});

test("changing graphics mid-day keeps the guests, the clock and the day", async ({ page }) => {
  // It draws High without a graphics card in CI, which is slow.
  test.setTimeout(180_000);
  await page.clock.install();
  await page.addInitScript((save) => {
    localStorage.setItem("sukihan-v3", save);
    localStorage.setItem("sukihan-graphics-v1", JSON.stringify({ choice: "low" }));
    // With nobody on staff to take the order, it waits for the player.
  }, JSON.stringify({ ...JSON.parse(lateGame), servers: 0 }));
  await page.goto("/?perf");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  const group = page.getByRole("button", { name: /^Party of \d waiting/ }).first();
  for (let i = 0; i < 60 && !(await group.isVisible()); i++) await page.clock.runFor(200);
  await group.dispatchEvent("click");
  await page.getByRole("button", { name: /^Seat them at table/ }).first().dispatchEvent("click");
  const order = page.getByRole("button", { name: /^Take the order/ }).first();
  for (let i = 0; i < 60 && !(await order.isVisible()); i++) await page.clock.runFor(200);

  await expect(order).toBeVisible();

  // Paused, so a slow machine can't let the guests run out of patience between the steps below.
  await page.getByRole("button", { name: "Pause" }).click();
  const time = await page.locator("#hud-time").textContent();
  await page.getByRole("button", { name: "Main menu" }).click();
  const status = await page.locator("#hud-status").textContent();
  await page.getByRole("radio", { name: "High" }).check();
  await page.clock.runFor(1200);
  await expect(page.locator("#perf")).toHaveAttribute("data-quality", "high");
  await expect(page.locator("#hud-status")).toHaveText(status ?? "");
  await page.getByRole("button", { name: "Resume" }).click();
  // The seated group is still at its table, waiting to order.
  await expect(order).toBeVisible();
  await expect(page.locator("#hud-time")).toHaveText(time ?? "");
});
