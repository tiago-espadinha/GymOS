import { expect, test, type Page } from "@playwright/test";

// The tab marker slides in from the old tab over 150 ms and the new screen fades in over 120 ms.
// The suite default is reduced motion, so the motion cases opt in.

const tab = (page: Page, name: string) => page.locator(".tab-bar__tab", { hasText: name });
const slow = (page: Page) => page.addStyleTag({ content: ":root { --motion-tab: 3s; --motion-screen: 3s }" });
const pseudo = (page: Page, name: string, props: string[]) =>
  tab(page, name).evaluate((node, names) => {
    const css = getComputedStyle(node, "::before");
    return names.map((n) => css.getPropertyValue(n));
  }, props);

// The slide's last frame, 1 ms before its end, is the resting marker pixel for pixel. The strip is
// the 8 px around the marker's edge, across the whole screen so an overhang shows too.
const expectLandsFlush = async (page: Page, name: string, edge: "top" | "bottom") => {
  const box = (await tab(page, name).boundingBox())!;
  const y = edge === "top" ? box.y - 2 : box.y + box.height - 6;
  const clip = { x: 0, y, width: page.viewportSize()!.width, height: 8 };
  await page.evaluate(() =>
    document.getAnimations().forEach((a) => {
      a.pause();
      a.currentTime = Number(a.effect!.getComputedTiming().duration) - 1;
    }),
  );
  await expect(tab(page, name)).toHaveAttribute("data-slide", "");
  const last = await page.screenshot({ clip });
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
  await expect(tab(page, name)).not.toHaveAttribute("data-slide", "");
  expect(last.equals(await page.screenshot({ clip }))).toBe(true);
};

test.describe("with motion allowed", () => {
  test.use({ reducedMotion: "no-preference" });

  test("no motion on first load", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    expect(await pseudo(page, "Plans", ["content"])).toEqual(["none"]);
  });

  test("the marker comes in from the old tab and the screen fades in", async ({ page }) => {
    await page.goto("/");
    await slow(page);
    const [from, to] = [(await tab(page, "Plans").boundingBox())!, (await tab(page, "Settings").boundingBox())!];
    await tab(page, "Settings").click();
    await expect(tab(page, "Settings")).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { name: /settings/i }).first()).toBeVisible();
    expect(await pseudo(page, "Settings", ["animation-name", "animation-duration", "content"])).toEqual([
      "tabSlide",
      "3s",
      '""',
    ]);
    await page.evaluate(() =>
      document.getAnimations().forEach((a) => {
        a.pause();
        a.currentTime = 0;
      }),
    );
    const start = await tab(page, "Settings").evaluate((n) => new DOMMatrix(getComputedStyle(n, "::before").transform));
    expect(Math.abs(start.e - (from.x - to.x))).toBeLessThan(1);
    expect(start.a).toBeCloseTo(from.width / to.width, 1);
    // The screen starts transparent, and only opacity animates on it.
    const fade = await page.locator(".mainContent").evaluate((n) => {
      const a = n.getAnimations()[0];
      return {
        opacity: getComputedStyle(n).opacity,
        props: Object.keys((a.effect as KeyframeEffect).getKeyframes()[0]),
      };
    });
    expect(fade.opacity).toBe("0");
    expect(fade.props).toContain("opacity");
    expect(fade.props).not.toContain("transform");
    await expectLandsFlush(page, "Settings", "top");
    await expect(page.locator(".mainContent")).toHaveCSS("opacity", "1");
  });

  // The slowed tests show both motions follow these tokens; the animations themselves can end
  // before they are read, so the real values are read from the tokens.
  test("the tokens are 150 and 120 ms", async ({ page }) => {
    await page.goto("/");
    // The built CSS may write 150ms as .15s.
    const ms = (name: string) =>
      page.evaluate((n) => {
        const v = getComputedStyle(document.documentElement).getPropertyValue(n).trim();
        return v.endsWith("ms") ? parseFloat(v) : parseFloat(v) * 1000;
      }, name);
    expect([await ms("--motion-tab"), await ms("--motion-screen")]).toEqual([150, 120]);
  });

  test("a tap during a switch cancels the first: one screen, marker on the last tab", async ({ page }) => {
    await page.goto("/");
    await slow(page);
    await tab(page, "Log").click();
    await tab(page, "Settings").click();
    await expect(tab(page, "Settings")).toHaveAttribute("aria-current", "page");
    await expect(tab(page, "Log")).not.toHaveAttribute("data-slide", "");
    expect(await page.locator(".mainContent").evaluate((n) => n.getAnimations().length)).toBe(1);
    expect(await page.locator(".mainContent > *").count()).toBe(1);
  });

  test("tapping the tab already shown does not move or fade anything", async ({ page }) => {
    await page.goto("/");
    await slow(page);
    await tab(page, "Plans").click();
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });
});

test.describe("wide top bar", () => {
  test.use({
    reducedMotion: "no-preference",
    viewport: { width: 1280, height: 800 },
    isMobile: false,
    hasTouch: false,
  });

  test("the marker slides along the bottom edge, scaled to the new tab", async ({ page }) => {
    await page.goto("/");
    await slow(page);
    // These tabs are as wide as their labels, so they move when the web font replaces the fallback.
    await expect(tab(page, "Settings")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const [from, to] = [(await tab(page, "Plans").boundingBox())!, (await tab(page, "Settings").boundingBox())!];
    await tab(page, "Settings").click();
    await page.evaluate(() =>
      document.getAnimations().forEach((a) => {
        a.pause();
        a.currentTime = 0;
      }),
    );
    const start = await tab(page, "Settings").evaluate((n) => new DOMMatrix(getComputedStyle(n, "::before").transform));
    expect(Math.abs(start.e - (from.x - to.x))).toBeLessThan(1);
    expect(start.a).toBeCloseTo(from.width / to.width, 1);
    expect(await pseudo(page, "Settings", ["height", "bottom"])).toEqual(["4px", "-4px"]);
    await expectLandsFlush(page, "Settings", "bottom");
  });
});

test("under reduced motion there is no fade", async ({ page }) => {
  await page.goto("/");
  await tab(page, "Settings").click();
  await expect(tab(page, "Settings")).toHaveAttribute("aria-current", "page");
  expect(await page.locator(".mainContent").evaluate((n) => n.getAnimations().length)).toBe(0);
});
