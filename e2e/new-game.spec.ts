import { expect, test, type Page } from "@playwright/test";

async function openStall(page: Page, name = "Lutong Bahay") {
  await page.goto("/");
  await page.getByRole("button", { name: "New game" }).click();
  await page.getByLabel("Name your restaurant").fill(name);
  await page.getByRole("button", { name: "Open the stall" }).click();
  await page.getByRole("button", { name: "I know how to play" }).click();
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
}

test("a new player sees their stall, the first goal and can buy a table", async ({ page }) => {
  await openStall(page);
  await expect(page.locator("#hud-brand")).toHaveText("Lutong Bahay");
  // The card says how it's going right now.
  await expect(page.locator("#hud-status")).toContainText(/Open · \d+ of 2 tables free · \d+ in line/);
  await expect(page.getByRole("button", { name: /^Lista: goals and chika\. Goal: Serve 60 customers/ })).toBeVisible();

  await page.getByRole("button", { name: "Negosyo" }).click();
  await page.locator("#item-table").getByRole("button", { name: "₱2,500" }).click();
  await expect(page.getByText("Add a table: done!")).toBeVisible();
  // The new table drops into Ayos so the player can place it.
  await expect(page.getByRole("region", { name: "Arrange your place" })).toContainText("Moving: Table 3");
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "Negosyo" }).click();
  await expect(page.getByText("3 tables", { exact: true })).toBeVisible();
});

test("the bottom bar has three hubs: Kusina for food, Lista for goals and chika, Negosyo for the business", async ({ page }) => {
  await openStall(page, "Hub Test");
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Kusina" }).click();
  await expect(page.getByRole("tab", { name: "Menu" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("region", { name: "Kusina" })).toContainText("Lumpiang Shanghai");
  await page.getByRole("button", { name: /^Lista/ }).click();
  await page.getByRole("tab", { name: "Goals" }).click();
  await expect(page.getByRole("region", { name: "Goals" })).toContainText("Hire a server");
  await page.getByRole("button", { name: "Negosyo" }).click();
  await page.getByRole("button", { name: "Staff", exact: true }).click();
  await expect(page.locator("#item-server")).toBeVisible();
});

test("sound and the tutorial are switches in the menu, not on the HUD", async ({ page }) => {
  await openStall(page, "Switch Test");
  await page.getByRole("button", { name: "Main menu" }).click();
  const sound = page.getByRole("switch", { name: "Sound" });
  await expect(sound).toHaveAttribute("aria-checked", "true");
  await sound.click();
  await expect(sound).toHaveAttribute("aria-checked", "false");
  await page.getByRole("button", { name: "Resume" }).click();
  await page.getByRole("button", { name: "Main menu" }).click();
  await expect(page.getByRole("switch", { name: "Sound" })).toHaveAttribute("aria-checked", "false");
});

test("a business day ends with a summary and a tip", async ({ page }) => {
  test.slow(); // WebGL under software rendering makes fake-clock frames expensive in CI.
  await page.clock.install();
  await openStall(page);
  await page.getByRole("button", { name: "Fast" }).click();
  // Step the clock instead of one big jump: slow CI machines draw fewer frames per jump.
  const done = page.getByRole("heading", { name: "Day 1 done!" });
  await page.clock.runFor(9_000);
  for (let i = 0; i < 60 && !(await done.isVisible()); i++) await page.clock.runFor(500);
  await expect(done).toBeVisible();
  await expect(page.getByText("Tip:")).toBeVisible();
  await page.getByRole("button", { name: "Open tomorrow" }).click();

  // Pick 1 of 3: the Suki deals, a quarter off.
  await expect(page.getByRole("heading", { name: "Pili ka ng isa" })).toBeVisible();
  const cash = async () => Number((await page.locator("#hud-cash").textContent())?.replace(/[^\d-]/g, ""));
  const before = await cash();
  const deal = page.locator(".deal:not([disabled])").first();
  const [full, now] = (await deal.locator(".deal-price").textContent())?.match(/[\d,]+/g)?.map((n) => Number(n.replace(/,/g, ""))) ?? [];
  expect(now).toBe(Math.round(((full ?? 0) * 0.75) / 10) * 10);
  await deal.click();
  await expect(page.getByRole("heading", { name: "Good morning!" })).toBeVisible();
  expect(await cash()).toBe(before - (now ?? 0));
});

test("the morning prep lets you pick a special, a market and how much to cook", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New game" }).click();
  await page.getByLabel("Name your restaurant").fill("Prep Test");
  await page.getByRole("button", { name: "Open the stall" }).click();
  await page.getByRole("button", { name: "I know how to play" }).click();
  await expect(page.getByRole("heading", { name: "Good morning!" })).toBeVisible();
  await expect(page.getByText("Monday, January 4")).toBeVisible();
  await page.getByRole("button", { name: /^Tapsilog/ }).click();
  await expect(page.getByRole("button", { name: /^Tapsilog/ })).toHaveAttribute("aria-pressed", "true");
  // Each heading has a "?" that explains it with today's numbers.
  await page.getByRole("button", { name: "Why? Palengke or supplier" }).click();
  await expect(page.locator("#why-market")).toContainText("You save ₱");
  await page.getByRole("button", { name: "Why? Prices" }).click();
  await expect(page.locator("#why-price")).toContainText("Mura: about");
  await page.getByRole("button", { name: /^Supplier/ }).click();
  const plates = page.locator(".stepper output b");
  const before = Number(await plates.textContent());
  await page.getByRole("button", { name: "10 more plates" }).click();
  await expect(plates).toHaveText(String(before + 10));
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  await expect(page.locator("#hud-time")).toBeVisible();
});


test("the date opens a calendar with paydays marked", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New game" }).click();
  await page.getByLabel("Name your restaurant").fill("Kalendaryo");
  await page.getByRole("button", { name: "Open the stall" }).click();
  await page.getByRole("button", { name: "I know how to play" }).click();
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Open the calendar" }).click();
  const calendar = page.getByRole("region", { name: "Calendar" });
  await expect(calendar).toContainText("January 2027");
  await expect(calendar.getByLabel("Friday, January 15, payday")).toBeVisible();
});

test("the main menu continues a saved restaurant and pauses the game when opened", async ({ page }) => {
  await openStall(page, "Menu Test");
  await page.getByRole("button", { name: "Main menu" }).click();
  await expect(page.getByRole("heading", { name: "Sukihan" })).toBeVisible();
  await page.getByRole("button", { name: "Resume" }).click();
  await expect(page.locator("#hud-brand")).toBeVisible();

  await page.reload();
  await expect(page.locator(".menu-save")).toHaveText("Menu Test · Day 1");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("#hud-brand")).toHaveText("Menu Test");
});

test("starting over from the menu asks first", async ({ page }) => {
  await openStall(page, "Old Stall");
  await page.getByRole("button", { name: "Main menu" }).click();
  await page.getByRole("button", { name: "New game" }).click();
  await page.getByRole("button", { name: "Yes, start over" }).click();
  await page.getByLabel("Name your restaurant").fill("New Stall");
  await page.getByRole("button", { name: "Open the stall" }).click();
  await page.getByRole("button", { name: "I know how to play" }).click();
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  await expect(page.locator("#hud-brand")).toHaveText("New Stall");
});

test("reloading mid-day picks the day up where it was", async ({ page }) => {
  test.slow();
  await page.clock.install();
  await openStall(page, "Reload Test");
  await page.clock.runFor(6_000);
  const before = await page.locator("#hud-time").textContent();
  expect(before).not.toBe("10:00 AM");

  await page.reload();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Good morning!" })).toHaveCount(0);
  await expect(page.getByText("Picked up the day where you left off")).toBeVisible();
  await expect(page.locator("#hud-time")).not.toHaveText("10:00 AM");
});

test("new chika lights a dot on Lista, and the chika tab leads with tips you can act on", async ({ page }) => {
  await openStall(page, "Chika Test");
  await page.getByRole("button", { name: "Pause" }).click();
  const lista = page.getByRole("button", { name: /^Lista/ });
  await expect(lista).toHaveAttribute("aria-label", /New chika$/);
  await lista.click();
  const panel = page.getByRole("region", { name: "Chika" });
  await expect(panel).toContainText("Payo ng kapitbahay");
  await expect(panel).toContainText("Next goal: Serve 60 customers");
  await expect(panel).toContainText("Chika Test opens its first stall");
  await expect(lista).not.toHaveAttribute("aria-label", /New chika$/);
  // A tip's button goes straight to the fix.
  await panel.getByRole("button", { name: "Show me" }).first().click();
  await expect(page.getByRole("region", { name: /Shop|Kusina/ })).toBeVisible();
});

test("with a mouse, the status card explains its numbers on hover", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "phone", "Hover tips are for mouse players.");
  await openStall(page, "Hover Test");
  await page.getByRole("button", { name: "Pause" }).click();
  const fame = page.locator(".fame-chip");
  await expect(fame).toHaveAttribute("data-tip", /people want to eat here tomorrow/);
  await fame.hover();
  const tip = await fame.evaluate((el) => getComputedStyle(el, "::after").content);
  expect(tip).toContain("people want to eat here tomorrow");
  await expect(page.locator("#hud-money")).toHaveAttribute("data-tip", /in wages and rent/);
});

test("tapping the stars explains what customers liked and what to fix", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New game" }).click();
  await page.getByLabel("Name your restaurant").fill("Stars Test");
  await page.getByRole("button", { name: "Open the stall" }).click();
  await page.getByRole("button", { name: "I know how to play" }).click();
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Why these stars?" }).click();
  await expect(page.getByRole("region", { name: "Your stars" })).toContainText("After your first day");
});
