import { expect, test } from "@playwright/test";

// A desktop browser whose scrollbar takes width, which headless Chromium hides by default. A launch
// option holds for a whole file, hence not in motion-small.
test.use({
  launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] },
  viewport: { width: 768, height: 400 },
  isMobile: false,
  hasTouch: false,
  reducedMotion: "no-preference",
});

test("a toast fades from where it stood when Undo brings in a scrollbar", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create New" }).click();
  await page.getByLabel("Exercise 1 name").fill("Row");
  await page.getByRole("button", { name: "Add exercise" }).click();
  await page.getByLabel("Exercise 2 name").fill("Curl");
  await page.addStyleTag({ content: ":root { --motion-toast-out: 4s }" });
  await page.getByRole("button", { name: "Remove exercise 2" }).click();
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
  await expect(page.locator('.createPlanFormList > li[aria-hidden="true"]')).toHaveCount(0);
  // Just tall enough for the page without the removed row.
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width: 768, height: height + 8 });
  const scrollbar = () => page.evaluate(() => window.innerWidth - document.documentElement.clientWidth);
  expect(await scrollbar()).toBe(0);

  const toast = page.getByRole("status");
  const live = (await toast.boundingBox())!;
  await toast.getByRole("button", { name: "Undo" }).click();
  const ghost = page.locator('body > .toast[aria-hidden="true"]');
  await expect(ghost).toHaveCount(1);
  expect(await scrollbar()).toBeGreaterThan(0);
  const copy = (await ghost.boundingBox())!;
  for (const side of ["x", "y", "width", "height"] as const) expect(Math.abs(copy[side] - live[side])).toBeLessThan(1);
});
