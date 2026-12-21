import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// A busy fine-dining restaurant, so the lunch rush brings plenty of requests.
const lateGame = readFileSync(new URL("./fixtures/late-game.json", import.meta.url), "utf8");

test("requests pop up during the rush and tapping one handles it", async ({ page }) => {
  test.slow();
  await page.clock.install();
  await page.addInitScript((save) => localStorage.setItem("sukihan-v3", save), lateGame);
  await page.goto("/");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  // Step until the rush brings the first request; one big jump can miss it on a slow machine.
  const bubble = page.locator(".req-bubble").first();
  await page.clock.runFor(4_000);
  for (let i = 0; i < 80 && !(await bubble.isVisible()); i++) await page.clock.runFor(250);
  await expect(bubble).toBeVisible();
  await bubble.dispatchEvent("click");
  await expect(page.locator(".toast.good").first()).toBeVisible();
});

test("the kitchen sheet lets you give a chef a day off", async ({ page }) => {
  await page.addInitScript((save) => localStorage.setItem("sukihan-v3", save), lateGame);
  await page.goto("/");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Kusina" }).click();
  await page.getByRole("tab", { name: "Chefs" }).click();
  await page.getByRole("region", { name: "Kitchen" }).getByRole("button", { name: "Day off" }).first().click();
  await expect(page.locator(".toast", { hasText: "gets tomorrow off" })).toBeVisible();
});

test("you seat a group, take their order, serve the food and collect the bill", async ({ page }) => {
  test.slow();
  await page.clock.install();
  await page.goto("/");
  await page.getByRole("button", { name: "New game" }).click();
  await page.getByLabel("Name your restaurant").fill("Host Test");
  await page.getByRole("button", { name: "Open the stall" }).click();
  await page.getByRole("button", { name: "Open for business" }).click();
  await page.getByRole("button", { name: "Skip tutorial" }).click();
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  const group = page.getByRole("button", { name: /^Party of \d waiting/ }).first();
  // A new stall is quiet, so step the clock until the first group walks up.
  for (let i = 0; i < 60 && !(await group.isVisible()); i++) await page.clock.runFor(200);
  await page.getByRole("button", { name: "Pause" }).click();
  // Tags and markers bob and can sit under other bubbles, so the click goes straight to the button.
  await group.dispatchEvent("click");
  const seat = page.getByRole("button", { name: /^Seat them at table/ }).first();
  await expect(seat).toBeVisible();
  await seat.dispatchEvent("click");
  await expect(page.getByRole("button", { name: /^Seat them at table/ })).toHaveCount(0);

  // They sit, you take the order, the kitchen cooks, you carry the plate out.
  await page.getByRole("button", { name: "Play" }).click();
  const order = page.getByRole("button", { name: /^Take the order/ }).first();
  for (let i = 0; i < 60 && !(await order.isVisible()); i++) await page.clock.runFor(200);
  await order.dispatchEvent("click");
  const serve = page.getByRole("button", { name: /^Serve .* to table/ }).first();
  for (let i = 0; i < 80 && !(await serve.isVisible()); i++) await page.clock.runFor(200);
  await serve.dispatchEvent("click");
  await expect(page.getByRole("button", { name: /^Serve .* to table/ })).toHaveCount(0);

  // They eat, ask for the bill, and the money lands the moment you tap.
  const bill = page.getByRole("button", { name: /^Collect the bill/ }).first();
  for (let i = 0; i < 80 && !(await bill.isVisible()); i++) await page.clock.runFor(200);
  // Like a counter's numbered order stub: the first group seated today is stub 1.
  await expect(bill).toHaveAttribute("aria-label", /, stub 1$/);
  const cash = page.locator("#hud-cash");
  const before = await cash.textContent();
  await bill.dispatchEvent("click");
  await expect(cash).not.toHaveText(before ?? "");
  await expect(page.locator(".cash-pop")).toBeVisible();
});
