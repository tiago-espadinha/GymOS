import { expect, test, type Page } from "@playwright/test";

// The Stats line draws left to right when an exercise shows or its range changes, and moves each
// point to its new height when the metric changes. The suite default is reduced motion, so the
// motion cases opt in and slow the tokens so a frame can be read.

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
const plan = {
  id: "p1",
  name: "Pull day",
  desc: "",
  exercises: [{ id: "e1", name: "Lat pulldown", muscleGroup: "Back" }],
};
const session = (ago: number, weight: string, reps: string) => ({
  id: `s${ago}`,
  planId: "p1",
  planName: "Pull day",
  date: daysAgo(ago),
  notes: "",
  exercises: [
    { id: "x", name: "Lat pulldown", muscleGroup: "Back", sets: [{ id: "s", weight, reps, completed: true }] },
  ],
});
const sessions = [
  session(200, "50", "10"),
  session(150, "57", "8"),
  session(80, "30", "10"),
  session(40, "35", "10"),
  session(20, "30", "12"),
  session(5, "40", "12"),
];

const curve = (page: Page) => page.locator(".statsChart .recharts-line-curve");
const dash = (page: Page) => curve(page).evaluate((el) => el.getAttribute("stroke-dasharray") ?? "");
const labels = (page: Page) => page.locator(".statsChartTick").allTextContents();

interface Frame {
  at: number;
  share: number; // the drawn share of the line: 1 once drawn
  d: string;
}

// Records the line on every frame for `ms`, starting now (start it before the action).
const record = (page: Page, ms: number) =>
  page.evaluate(
    (duration) =>
      new Promise<Frame[]>((resolve) => {
        const frames: Frame[] = [];
        const start = performance.now();
        const tick = () => {
          const path = document.querySelector(".statsChart .recharts-line-curve");
          const [drawn, length] = (path?.getAttribute("stroke-dasharray") ?? "").split(/[\s,]+/).map(parseFloat);
          if (path)
            frames.push({
              at: performance.now() - start,
              share: length ? drawn / length : 1,
              d: path.getAttribute("d") ?? "",
            });
          if (performance.now() - start < duration) requestAnimationFrame(tick);
          else resolve(frames);
        };
        tick();
      }),
    ms,
  );

// A line that starts near nothing, only grows, ends whole, and takes about the token's time to do it.
const expectDraw = (frames: Frame[], tokenMs: number) => {
  const start = frames.findIndex((f) => f.share < 0.3);
  expect(start).toBeGreaterThanOrEqual(0);
  const grown = frames.slice(start);
  expect(grown.every((f, i) => i === 0 || f.share >= grown[i - 1].share - 0.001)).toBe(true);
  expect(grown[grown.length - 1].share).toBeGreaterThan(0.99);
  const whole = grown.find((f) => f.share > 0.99)!;
  expect(whole.at - grown[0].at).toBeGreaterThan(tokenMs * 0.7);
  expect(whole.at - grown[0].at).toBeLessThan(tokenMs * 1.5);
};

// On every frame of `ms`: how many visible dots lie right of the line's drawn end. `checked` counts
// the frames with a partly drawn line, `hid` whether a dot was waiting in any of them.
const watchDots = (page: Page, ms: number) =>
  page.evaluate(
    (duration) =>
      new Promise<{ ahead: number; checked: number; hid: boolean }>((resolve) => {
        const result = { ahead: 0, checked: 0, hid: false };
        const start = performance.now();
        const tick = () => {
          const path = document.querySelector<SVGPathElement>(".statsChart .recharts-line-curve");
          const [drawn, length] = (path?.getAttribute("stroke-dasharray") ?? "").split(/[\s,]+/).map(parseFloat);
          if (path && length && drawn < length) {
            const matrix = path.getScreenCTM()!;
            const end = path.getPointAtLength(path.getTotalLength() * (drawn / length)).x * matrix.a + matrix.e;
            result.checked++;
            document
              .querySelectorAll(".statsChart [data-kind] circle, .statsChart circle[data-kind]")
              .forEach((dot) => {
                const box = dot.getBoundingClientRect();
                if (getComputedStyle(dot).visibility !== "visible") result.hid = true;
                else if ((box.left + box.right) / 2 > end + 1) result.ahead++;
              });
          }
          if (performance.now() - start < duration) requestAnimationFrame(tick);
          else resolve(result);
        };
        tick();
      }),
    ms,
  );

const expectBehindLine = ({ ahead, checked, hid }: Awaited<ReturnType<typeof watchDots>>) => {
  expect(checked).toBeGreaterThan(10);
  expect(hid).toBe(true);
  expect(ahead).toBe(0);
};

async function expectAllDots(page: Page, count: number) {
  const dots = page.locator(".statsChart [data-kind]");
  await expect(dots).toHaveCount(count);
  for (const dot of await dots.all()) await expect(dot).toBeVisible();
}

async function openStats(page: Page, css: string, beforeClick?: () => Promise<void>) {
  await page.addInitScript(
    ([p, s]) => {
      localStorage.setItem("gym:plans", JSON.stringify([p]));
      localStorage.setItem("gym:sessions", JSON.stringify(s));
    },
    [plan, sessions] as const,
  );
  await page.goto("/");
  await page.addStyleTag({ content: `:root { ${css} }` });
  await beforeClick?.();
  await page.getByText("Stats", { exact: true }).first().click();
}

let first: Promise<Frame[]>;

test.describe("with motion allowed", () => {
  test.use({ reducedMotion: "no-preference" });

  test("the line draws when Stats shows and again when the range changes", async ({ page }) => {
    await openStats(page, "--motion-draw: 1s", async () => {
      first = record(page, 2500);
    });
    expectDraw(await first, 1000);
    const second = record(page, 2500);
    await page.getByRole("group", { name: "Time range" }).getByRole("button", { name: "3M", exact: true }).click();
    expectDraw(await second, 1000);
  });

  test("a metric change morphs the line while the scale labels change at once", async ({ page }) => {
    await openStats(page, "--motion-draw: 50ms; --motion-morph: 1s");
    await expect(curve(page)).toBeVisible();
    await page.waitForTimeout(300);
    const labelsBefore = await labels(page);
    const recording = record(page, 2000);
    await page.getByRole("group", { name: "Metric" }).getByRole("button", { name: "Total", exact: true }).click();
    // The labels are the new metric's by the time the click returns; the line is still on its way.
    expect(await labels(page)).not.toEqual(labelsBefore);
    const frames = await recording;
    expect(new Set(frames.map((f) => f.d)).size).toBeGreaterThan(4); // the old shape, the new one and several between
    expect(frames[frames.length - 1].d).not.toBe(frames[0].d);
    // A morph, not a draw: the line never starts over from nothing.
    expect(Math.min(...frames.map((f) => f.share))).toBeGreaterThan(0.5);
  });

  test("no dot shows ahead of the line while it draws, and all show once it is drawn", async ({ page }) => {
    let probe: ReturnType<typeof watchDots>;
    await openStats(page, "--motion-draw: 1.5s", async () => {
      probe = watchDots(page, 2300);
    });
    expectBehindLine(await probe!);
    await expectAllDots(page, 6);
  });

  test("going back to a range mid-draw waits for the line again", async ({ page }) => {
    await openStats(page, "--motion-draw: 1.5s");
    await expectAllDots(page, 6);
    const range = page.getByRole("group", { name: "Time range" });
    await range.getByRole("button", { name: "3M", exact: true }).click();
    await page.waitForTimeout(300);
    await range.getByRole("button", { name: "All", exact: true }).click();
    expectBehindLine(await watchDots(page, 2300));
    await expectAllDots(page, 6);
  });

  test("a metric change mid-draw keeps the dots behind the line", async ({ page }) => {
    await openStats(page, "--motion-draw: 3s; --motion-morph: 1s");
    await expect(page.locator(".statsChart [data-kind]")).toHaveCount(6);
    await page.waitForTimeout(600);
    const probe = watchDots(page, 1800);
    await page.getByRole("group", { name: "Metric" }).getByRole("button", { name: "Total", exact: true }).click();
    expectBehindLine(await probe);
    await expectAllDots(page, 6);
  });

  test("dots and the accessible description stay", async ({ page }) => {
    await openStats(page, "--motion-draw: 1.5s");
    await expect(page.locator('.statsChart[role="img"]')).toHaveAttribute("aria-label", /Lat pulldown/);
    await expect(page.locator('.statsChart [data-kind="last"]')).toHaveCount(1);
  });
});

test("under reduced motion the line is drawn at once", async ({ page }) => {
  await openStats(page, "");
  await expect(curve(page)).toBeVisible();
  expect(await dash(page)).toBe("");
  await expect(page.locator(".statsChart [data-kind]").first()).toBeVisible(); // dots at once
  await page.getByRole("group", { name: "Metric" }).getByRole("button", { name: "Total", exact: true }).click();
  await expect.poll(() => labels(page).then((l) => l.length)).toBeGreaterThan(0);
  expect(await dash(page)).toBe("");
});
