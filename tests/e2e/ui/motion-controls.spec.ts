import { expect, test, type Locator, type Page } from "@playwright/test";

// Switches and segmented controls move over 150 ms; with reduced motion they change at once.
// The suite default is reduce, so the motion cases opt in.

const open = async (page: Page) => {
  await page.goto("/");
  await page.getByText("Settings", { exact: true }).first().click();
};

const units = (page: Page) => page.getByRole("group", { name: "Distance unit" });
const style = (el: Locator, pseudo: string | null, props: string[]) =>
  el.evaluate(
    (node, [p, names]) => {
      const css = getComputedStyle(node, p as string | null);
      return (names as string[]).map((name) => css.getPropertyValue(name));
    },
    [pseudo, props] as const,
  );

test.describe("with motion allowed", () => {
  test.use({ reducedMotion: "no-preference" });

  test("a switch slides its square and blends its colours over 150 ms, the state swapping at once", async ({
    page,
  }) => {
    await open(page);
    const sw = page.getByRole("switch").first();
    const thumb = sw.locator(".switch__thumb");
    const track = sw.locator(".switch__track");
    expect(await style(thumb, null, ["transition-duration", "transition-property"])).toEqual([
      "0.15s, 0.15s",
      "transform, background-color",
    ]);
    expect(await style(track, null, ["transition-duration"])).toEqual(["0.15s, 0.15s"]);
    const was = await sw.getAttribute("aria-checked");
    await sw.click();
    await expect(sw).toHaveAttribute("aria-checked", was === "true" ? "false" : "true");
    await expect(sw.locator(".switch__state")).toHaveText(was === "true" ? "Off" : "On");
    // It settles: the thumb ends at the new side.
    const box = async (el: Locator) => (await el.boundingBox())!;
    await expect
      .poll(async () => {
        const t = await box(track),
          h = await box(thumb);
        return was === "true" ? h.x - t.x < 8 : t.x + t.width - (h.x + h.width) < 8;
      })
      .toBe(true);
  });

  // Slowed so the slide is still running when read; the token's own 150 ms is in motion.test.ts.
  const slow = (page: Page) => page.addStyleTag({ content: ":root { --motion-segment: 3s }" });
  const finishAll = (page: Page) => page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));

  test("a tapped segment brings its block in from the old one; the label changes at once", async ({ page }) => {
    await open(page);
    await slow(page);
    const [km, mi] = [units(page).getByRole("button", { name: "km" }), units(page).getByRole("button", { name: "mi" })];
    await expect(km).toHaveAttribute("aria-pressed", "true");
    await mi.click();
    await expect(mi).toHaveAttribute("aria-pressed", "true");
    await expect(km).toHaveAttribute("aria-pressed", "false");
    expect(await style(mi, "::before", ["animation-name", "animation-duration", "content"])).toEqual([
      "segmentedSlide",
      "3s",
      '""',
    ]);
    // At its start the block sits where the old segment was.
    await page.evaluate(() =>
      document.getAnimations().forEach((a) => {
        a.pause();
        a.currentTime = 0;
      }),
    );
    const [from, to] = [(await km.boundingBox())!, (await mi.boundingBox())!];
    const start = await mi.evaluate((node) => new DOMMatrix(getComputedStyle(node, "::before").transform));
    expect(start.e).toBeCloseTo(from.x - to.x, 0);
    expect(start.a).toBeCloseTo(from.width / to.width, 1);
    await finishAll(page);
    await expect(mi).not.toHaveAttribute("data-slide", "");
    expect(await style(mi, "::before", ["content"])).toEqual(["none"]);
  });

  test("a second tap during the slide acts at once and ends on the second choice", async ({ page }) => {
    await open(page);
    await slow(page);
    const [km, mi] = [units(page).getByRole("button", { name: "km" }), units(page).getByRole("button", { name: "mi" })];
    await mi.click();
    await km.click();
    await expect(km).toHaveAttribute("aria-pressed", "true");
    await expect(mi).toHaveAttribute("aria-pressed", "false");
    expect(await style(km, "::before", ["animation-name"])).toEqual(["segmentedSlide"]);
    expect(await style(mi, "::before", ["content"])).toEqual(["none"]);
    await finishAll(page);
    await expect(units(page).locator("[data-slide]")).toHaveCount(0);
  });

  test("no segment block moves on first load", async ({ page }) => {
    await open(page);
    await expect(units(page).locator("[data-slide]")).toHaveCount(0);
  });
});

test.describe("with reduced motion", () => {
  test("a switch and a segmented control change with no motion", async ({ page }) => {
    await open(page);
    const sw = page.getByRole("switch").first();
    expect(await style(sw.locator(".switch__thumb"), null, ["transition-duration"])).toEqual(["0s, 0s"]);
    expect(await style(sw.locator(".switch__track"), null, ["transition-duration"])).toEqual(["0s, 0s"]);
    await units(page).getByRole("button", { name: "mi" }).click();
    // The browser may print the zero as 0ms or 0s.
    expect(
      await page.evaluate(() =>
        parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--motion-segment")),
      ),
    ).toBe(0);
  });
});
