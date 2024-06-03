import { expect, test } from "@playwright/test";

test("app loads and shows the main navigation", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Plans").first()).toBeVisible();
  await expect(page.getByText("Log").first()).toBeVisible();
  await expect(page.getByText("Stats").first()).toBeVisible();
  await expect(page.getByText("Settings").first()).toBeVisible();
});

test('a tab saved as "progress" before the rename opens Stats', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("gym:tab", JSON.stringify("progress")));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Stats", level: 1 })).toBeAttached();
});
