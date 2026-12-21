import { expect, test, type Page } from "@playwright/test";

async function openStall(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "New game" }).click();
  await page.getByLabel("Name your restaurant").fill("Ayos Test");
  await page.getByRole("button", { name: "Open the stall" }).click();
  await page.getByRole("button", { name: "Open for business" }).click();
  await page.getByRole("button", { name: "Skip tutorial" }).click();
  await page.getByRole("button", { name: "Open at 10 AM" }).click();
  await page.getByRole("button", { name: "Pause" }).click();
}

const bar = (page: Page) => page.getByRole("region", { name: "Arrange your place" });

test("Ayos moves a table on the grid, and the spot is kept after a reload", async ({ page }) => {
  await openStall(page);
  await page.getByRole("button", { name: "Negosyo" }).click();
  await page.getByRole("button", { name: /^Ayos Arrange/ }).click();
  await expect(bar(page)).toBeVisible();
  // The rest of the HUD steps aside while arranging.
  await expect(page.getByRole("button", { name: "Negosyo" })).toBeHidden();

  const chip = page.locator('.ayos-chip[data-piece="table:0"]');
  const [c, r] = ((await chip.getAttribute("data-cell")) ?? "").split(",").map(Number);
  await chip.click();
  await expect(bar(page)).toContainText("Moving: Table 1");
  await page.getByRole("button", { name: "Move forward" }).click();
  await page.getByRole("button", { name: "Move forward" }).click();
  await expect(chip).toHaveAttribute("data-cell", `${c},${(r ?? 0) + 2}`);
  await page.getByRole("button", { name: "Done" }).click();
  await expect(bar(page)).toBeHidden();

  await page.reload();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Negosyo" }).click();
  await page.getByRole("button", { name: /^Ayos Arrange/ }).click();
  await expect(page.locator('.ayos-chip[data-piece="table:0"]')).toHaveAttribute("data-cell", `${c},${(r ?? 0) + 2}`);
});

test("Ayos refuses a spot that's taken and says why", async ({ page }) => {
  await openStall(page);
  await page.getByRole("button", { name: "Negosyo" }).click();
  await page.getByRole("button", { name: /^Ayos Arrange/ }).click();
  await page.locator('.ayos-chip[data-piece="table:0"]').click();
  // Slide right until it bumps into the other table.
  for (let i = 0; i < 8; i++) await page.getByRole("button", { name: "Move right" }).click();
  await expect(page.locator(".toast").first()).toHaveText(/Something's already there|Keep|Staff can't reach|Doesn't fit/);
});
