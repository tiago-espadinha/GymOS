import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

const plan = {
  id: "p1",
  name: "Pull day",
  desc: "",
  exercises: [
    { id: "e1", name: "Lat pulldown", muscleGroup: "Back" },
    { id: "e2", name: "Plank", muscleGroup: "Core", category: "calisthenics", trackingType: "time" },
    { id: "e3", name: "Row", muscleGroup: "Back" },
    { id: "e4", name: "Seated row", muscleGroup: "Back" },
  ],
};

const session = (ago: number, name: string, weight: string, reps: string) => ({
  id: `${name}-${ago}`,
  planId: "p1",
  planName: "Pull day",
  date: daysAgo(ago),
  notes: "",
  exercises: [{ id: "x", name, muscleGroup: "Back", sets: [{ id: "s", weight, reps, completed: true }] }],
});

const sessions = [
  session(200, "Lat pulldown", "50", "10"),
  session(150, "Lat pulldown", "57", "8"),
  session(80, "Lat pulldown", "30", "10"),
  session(60, "Lat pulldown", "35", "10"),
  session(20, "Lat pulldown", "30", "12"),
  session(5, "Lat pulldown", "40", "12"),
  session(200, "Row", "60", "10"),
  session(30, "Seated row", "60", "10"),
  session(3, "Seated row", "65", "10"),
];

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    ([p, s]) => {
      localStorage.setItem("gym:plans", JSON.stringify([p]));
      localStorage.setItem("gym:sessions", JSON.stringify(s));
    },
    [plan, sessions] as const,
  );
  await page.goto("/");
  await page.getByText("Stats", { exact: true }).first().click();
});

const picker = (page: Page) => page.getByRole("button", { name: /^Exercise: / });
const pick = async (page: Page, name: string) => {
  await picker(page).click();
  await page.getByRole("dialog").getByRole("searchbox", { name: "Search exercises" }).fill(name);
  await page
    .getByRole("option", { name: new RegExp(`^${name}`, "i") })
    .first()
    .click();
};
const metric = (page: Page, name: string) =>
  page.getByRole("group", { name: "Metric" }).getByRole("button", { name, exact: true });
const rings = (page: Page) => page.locator('.statsChart circle[stroke="var(--color-accent)"]');
const figures = (page: Page) => page.locator(".statsStatValue");
const caption = (page: Page) => page.locator(".statsCaption");
const range = (page: Page, name: string) =>
  page.getByRole("group", { name: "Time range" }).getByRole("button", { name, exact: true });

for (const width of [375, 768]) {
  test(`the Stats title is the same size as the Plans title at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const titleSize = () => page.getByRole("heading", { level: 1 }).evaluate((el) => getComputedStyle(el).fontSize);
    await expect(page.getByRole("heading", { name: "Stats", level: 1 })).toBeVisible();
    const stats = await titleSize();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await page.getByRole("navigation", { name: "Main" }).getByText("Plans").click();
    await expect(page.getByRole("heading", { name: "1 Plan", level: 1 })).toBeVisible();
    expect(stats).toBe(await titleSize());
  });
}

test("shows last and best for the chosen metric", async ({ page }) => {
  await expect(picker(page)).toHaveAccessibleName("Exercise: Lat pulldown. Change");
  await expect(figures(page)).toHaveText(["40.0kg/rep", "57.0kg/rep"]);
  await page.getByRole("group", { name: "Metric" }).getByRole("button", { name: "Peak" }).click();
  await expect(figures(page)).toHaveText(["40kg × 12", "57kg × 8"]);
  await expect(page.locator(".statsStatKicker").nth(0)).toContainText("Last ·");
  await expect(page.getByRole("group", { name: "Metric" }).getByRole("button")).toHaveCount(4);
});

test("ranges narrow the chart and keep last and best", async ({ page }) => {
  await expect(caption(page)).toContainText("6 sessions");
  await expect(page.locator(".statsAnalysis p")).toHaveText([
    "Lat pulldown tracked across 6 sessions.",
    "1 personal record achieved.",
    "Overall decline of 10.0 kg/rep from first session.",
  ]);
  await expect(page.locator('.statsChart circle[fill="var(--color-accent)"]')).toHaveCount(1);
  for (const [name, text] of [
    ["5S", "last 5 of 6"],
    ["10S", "6 sessions"],
    ["1M", "last 2 of 6"],
    ["3M", "last 4 of 6"],
  ]) {
    await range(page, name).click();
    await expect(range(page, name)).toHaveAttribute("aria-pressed", "true");
    await expect(caption(page)).toContainText(text);
  }
  await expect(figures(page)).toHaveText(["40.0kg/rep", "57.0kg/rep"]);
  await expect(page.locator(".statsAnalysis p")).toHaveText([
    "Lat pulldown tracked across 4 sessions.",
    "Overall gain: 10.0 kg/rep.",
  ]);
});

test("ranges with no sessions are disabled and fall back to All", async ({ page }) => {
  await range(page, "1M").click();
  await pick(page, "Row");
  await expect(range(page, "1M")).toBeDisabled();
  await expect(range(page, "3M")).toBeDisabled();
  await expect(range(page, "All")).toHaveAttribute("aria-pressed", "true");
  await expect(caption(page).locator(".statsCount")).toHaveText("1 session");
});

test("an exercise without sessions shows the board empty state and Go to Log opens Log", async ({ page }) => {
  await pick(page, "Plank");
  await expect(page.getByRole("heading", { name: "Nothing logged yet" })).toBeVisible();
  await expect(page.getByText("Plank is in 1 plan but has no saved sets.")).toBeVisible();
  await expect(page.locator(".statsChart")).toHaveCount(0);
  await expect(page.getByRole("group", { name: "Metric" })).toHaveCount(0);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => `${v.id} (${v.nodes.length})`)).toEqual([]);
  await page.getByRole("button", { name: "Go to Log" }).click();
  await expect(page.getByRole("button", { name: "Log", exact: true })).toHaveAttribute("aria-current", "page");
});

test("the exercise search filters by name, counts and shows each history", async ({ page }) => {
  await picker(page).click();
  const sheet = page.getByRole("dialog");
  const search = sheet.getByRole("searchbox", { name: "Search exercises" });
  await expect(search).toBeFocused();
  await expect(sheet.getByText("4 exercises")).toBeVisible();
  await expect(sheet.getByRole("option", { name: /Lat pulldown/ })).toHaveAttribute("aria-selected", "true");
  await expect(sheet.getByRole("option", { name: /Lat pulldown/ })).toContainText("6 sessions · last");
  await expect(sheet.getByRole("option", { name: /Plank/ })).toContainText("No sessions yet");

  await search.fill("ROW");
  await expect(sheet.getByRole("option")).toHaveText([/^Row/, /^Seated row/]);
  await expect(sheet.getByText("2 of 4 exercises")).toBeVisible();
  await search.press("ArrowDown");
  await expect(sheet.getByRole("option", { name: /^Row/ })).toBeFocused();

  await search.fill("squat");
  await expect(sheet.getByText("No exercise matches “squat”.")).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => `${v.id} (${v.nodes.length})`)).toEqual([]);

  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(picker(page)).toBeFocused();
  await expect(picker(page)).toHaveAccessibleName("Exercise: Lat pulldown. Change");
});

test("PRs get rings, and Best is kept when the latest session is not a PR", async ({ page }) => {
  // Average per rep: 50, 57, 30, 35, 30, 40; only 57 beats everything before it.
  await expect(rings(page)).toHaveCount(1);
  await expect(page.locator(".statsChartPR")).toHaveCount(0);
  await expect(page.locator(".statsLegend")).toHaveText("PR");
  await expect(page.locator(".statsChart")).toHaveAttribute("aria-label", /, 1 personal record$/);
  await expect(page.locator(".statsStatKicker").nth(1)).toContainText("Best ·");
  await range(page, "1M").click();
  await expect(rings(page)).toHaveCount(0);
  await expect(page.locator(".statsLegend")).toHaveCount(0);
});

test("a latest PR is labelled on the chart and replaces Best with NEW PR", async ({ page }) => {
  await pick(page, "Seated row");
  await expect(page.locator(".statsChartPR")).toHaveText("PR");
  await expect(page.locator(".statsStatKicker").nth(1)).toHaveText("New PR");
  await expect(page.getByText(/^Up 5\.0 kg\/rep on your previous best \(60\.0, /)).toBeVisible();
  await expect(page.locator(".statsChart")).toHaveAttribute("aria-label", /the latest one a PR$/);
});

test("every session gets a node, distinct from PR rings and the latest point", async ({ page }) => {
  // Lat pulldown: six sessions, one PR (57), the latest (40) not a PR.
  const nodes = page.locator(".statsChart [data-kind]");
  await expect(nodes).toHaveCount(6);
  await expect(page.locator('.statsChart [data-kind="session"]')).toHaveCount(4);
  await expect(page.locator('.statsChart [data-kind="pr"]')).toHaveCount(1);
  await expect(page.locator('.statsChart [data-kind="last"]')).toHaveCount(1);
  // A plain node is a solid dot; a PR is a hollow ring, so they differ by shape as well as colour.
  await expect(page.locator('.statsChart [data-kind="session"]').first()).toHaveAttribute("fill", "var(--color-text)");
  await expect(page.locator('.statsChart [data-kind="pr"]')).toHaveAttribute("fill", "var(--color-bg)");
  await expect(page.locator(".statsLegendSession")).toHaveText("Session");
  await range(page, "5S").click();
  await expect(nodes).toHaveCount(5);
});

// Label boxes, and how close the line (sampled every 2px) and the nodes come to them.
const labelClearance = (page: Page) =>
  page
    .locator(".statsChart")
    .first()
    .evaluate((chart) => {
      const labels = [...chart.querySelectorAll(".statsChartTick")].map((el) => el.getBoundingClientRect());
      const path = chart.querySelector<SVGPathElement>(".recharts-line-curve")!;
      const ctm = path.getScreenCTM()!;
      const samples: Array<{ x: number; y: number; r: number }> = [];
      for (let d = 0; d <= path.getTotalLength(); d += 2) {
        const p = path.getPointAtLength(d).matrixTransform(ctm);
        samples.push({ x: p.x, y: p.y, r: 1.5 });
      }
      for (const node of chart.querySelectorAll("circle")) {
        const b = node.getBoundingClientRect();
        samples.push({ x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 });
      }
      const gap = (s: { x: number; y: number; r: number }, l: DOMRect) =>
        Math.hypot(Math.max(l.left - s.x, 0, s.x - l.right), Math.max(l.top - s.y, 0, s.y - l.bottom)) - s.r;
      return { labels: labels.length, closest: Math.min(...samples.flatMap((s) => labels.map((l) => gap(s, l)))) };
    });

test("the line and its nodes keep clear of the y-axis labels on every metric, phone and wide", async ({ page }) => {
  await pick(page, "Lat pulldown");
  for (const width of [412, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const name of ["Average", "Peak", "Total", "e1RM"]) {
      await metric(page, name).click();
      // The chart re-lays itself out after a resize; let it settle.
      await expect(async () => {
        const { labels, closest } = await labelClearance(page);
        expect(labels, `${name} ${width}`).toBe(2);
        expect(closest, `${name} ${width}`).toBeGreaterThanOrEqual(3);
      }).toPass({ timeout: 3000 });
    }
  }
});

test("on a phone the chart runs edge to edge and a rising line starts under the labels", async ({ page }) => {
  await pick(page, "Seated row");
  const width = page.viewportSize()!.width;
  const chart = (await page.locator(".statsChart").boundingBox())!;
  expect(chart.x).toBe(0);
  expect(chart.width).toBe(width);
  const labelLeft = await page
    .locator(".statsChartTick")
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().left));
  for (const left of labelLeft) expect(left).toBeCloseTo(16, 0);
  const centres = await page.locator(".statsChart circle").evaluateAll((els) =>
    els.map((el) => {
      const b = el.getBoundingClientRect();
      return b.x + b.width / 2;
    }),
  );
  expect(Math.min(...centres)).toBeCloseTo(16, 0);
  expect(Math.max(...centres)).toBeCloseTo(width - 16, 0);
});

test("the info button explains the selected metric, by keyboard alone", async ({ page }) => {
  const info = page.getByRole("button", { name: "About Average" });
  const panel = page.locator(".statsInfoPanel");
  await expect(info).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toBeHidden();
  const box = (await info.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);

  await info.focus();
  await page.keyboard.press("Enter");
  await expect(info).toHaveAttribute("aria-expanded", "true");
  await expect(panel).toContainText("Weight per rep across the session");
  await expect(panel).toContainText("A PR is a session that beat every earlier one on this metric.");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => `${v.id} (${v.nodes.length})`)).toEqual([]);

  // It stays open while the metric changes, and follows it.
  await metric(page, "e1RM").click();
  await expect(page.getByRole("button", { name: "About e1RM" })).toHaveAttribute("aria-expanded", "true");
  await expect(panel).toContainText("Epley");
  await expect(figures(page)).toHaveText(["56.0kg", "72.2kg"]);

  // Focus is on the e1RM segment: Escape still closes the panel and hands focus to the info button.
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(page.getByRole("button", { name: "About e1RM" })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(panel).toBeVisible();
});

const centreX = async (el: ReturnType<Page["locator"]>) => {
  const b = (await el.boundingBox())!;
  return b.x + b.width / 2;
};

for (const [width, accent, rgb] of [
  [375, "lime", "rgb(198, 255, 61)"],
  [768, "lime", "rgb(198, 255, 61)"],
  [1280, "red", "rgb(255, 64, 64)"],
] as const) {
  test(`the info callout floats over the chart with its notch on the selected metric at ${width}px (${accent})`, async ({
    page,
  }) => {
    await page.evaluate((a) => localStorage.setItem("gym:accent", JSON.stringify(a)), accent);
    await page.setViewportSize({ width, height: 900 });
    await page.reload();
    await page.getByText("Stats", { exact: true }).first().click();
    const panel = page.locator(".statsInfoPanel");
    const notch = page.locator(".statsInfoNotch");
    const chart = page.locator(".statsFigure");
    const before = [await figures(page).first().boundingBox(), await chart.boundingBox()];

    await page.getByRole("button", { name: "About Average" }).click();
    await expect(panel).toBeVisible();
    await expect(panel.getByText("About Average", { exact: true })).toBeVisible();
    // Nothing below moves, and the callout lies over the figures.
    expect([await figures(page).first().boundingBox(), await chart.boundingBox()]).toEqual(before);
    const p = (await panel.boundingBox())!;
    expect(p.y + p.height).toBeGreaterThan(before[0]!.y);
    await expect(notch).toHaveCSS("border-bottom-color", rgb);
    await expect(panel).toHaveCSS("border-top-color", rgb);
    expect(Math.abs((await centreX(notch)) - (await centreX(metric(page, "Average"))))).toBeLessThan(1);

    await metric(page, "e1RM").click();
    await expect(panel.getByText("About e1RM", { exact: true })).toBeVisible();
    await expect(panel).toContainText("Epley");
    await expect
      .poll(async () => Math.abs((await centreX(notch)) - (await centreX(metric(page, "e1RM")))))
      .toBeLessThan(1);
    // The e1RM figures differ, so compare its chart with the callout open and closed.
    const open = await chart.boundingBox();
    await page.keyboard.press("Escape");
    expect(await chart.boundingBox()).toEqual(open);

    // Reopened after a metric change while closed, the notch starts on the new segment.
    await metric(page, "Total").click();
    await page.getByRole("button", { name: "About Total" }).click();
    expect(Math.abs((await centreX(notch)) - (await centreX(metric(page, "Total"))))).toBeLessThan(1);
  });
}

test("the info callout closes on its close button, a tap outside and a new exercise", async ({ page }) => {
  const info = page.getByRole("button", { name: "About Average" });
  const panel = page.locator(".statsInfoPanel");

  await info.click();
  await page.keyboard.press("Tab");
  const close = panel.getByRole("button", { name: "Close Average info" });
  await expect(close).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(panel).toBeHidden();
  await expect(info).toBeFocused();

  // A tap outside only closes: Settings does not open.
  await info.click();
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByRole("heading", { name: "Settings" })).toHaveCount(0);
  await expect(info).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("heading", { name: "Stats", level: 1 })).toBeVisible();

  // Tabbing on past the close button closes the callout, so focus never lands under it.
  await info.click();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(panel).toBeHidden();
  await expect(page.locator(".statsInfoPanel :focus")).toHaveCount(0);

  // From the keyboard the outside button still acts, and a new exercise starts with it closed.
  await info.click();
  await picker(page).focus();
  await page.keyboard.press("Enter");
  await expect(panel).toBeHidden();
  await page.getByRole("dialog").getByRole("searchbox", { name: "Search exercises" }).fill("Seated row");
  await page.getByRole("option", { name: /^Seated row/i }).click();
  await expect(page.getByRole("button", { name: "About Average" })).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toBeHidden();
});

test("the info callout grows in 150ms, and appears at once with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" }); // the suite default is reduce
  const panel = page.locator(".statsInfoPanel");
  await page.getByRole("button", { name: "About Average" }).click();
  await expect(panel).toHaveCSS("animation-duration", "0.15s");
  await page.keyboard.press("Escape");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "About Average" }).click();
  await expect(panel).toHaveCSS("animation-duration", "0s");
});

test("Stats with data has no detectable WCAG A/AA violations", async ({ page }) => {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => `${v.id} (${v.nodes.length})`)).toEqual([]);
});

// How far each stat figure's text runs past its column; the grid gap separates the columns.
const pastColumn = (page: Page) =>
  page.locator(".statsStat").evaluateAll((stats) =>
    stats.map((stat) => {
      const range = document.createRange();
      range.selectNodeContents(stat.querySelector(".statsStatFigure")!);
      return range.getBoundingClientRect().right - stat.getBoundingClientRect().right;
    }),
  );

const hold = (ago: number, duration: string) => ({
  ...session(ago, "Plank", "", ""),
  exercises: [{ ...plan.exercises[1], sets: [{ id: "s", weight: "", reps: "", duration, completed: true }] }],
});

// The latest session is the lower one, so Best stays beside Last instead of the new PR note.
for (const width of [320, 375]) {
  test(`long stat figures stay inside their columns at ${width}px`, async ({ page }) => {
    await page.addInitScript(
      (s) => localStorage.setItem("gym:sessions", JSON.stringify(s)),
      [
        session(30, "Lat pulldown", "570", "10"),
        session(5, "Lat pulldown", "400", "10"),
        session(30, "Row", "1710", "10"),
        session(5, "Row", "1200", "10"),
        hold(30, "4000"),
        hold(5, "3600"),
      ],
    );
    await page.setViewportSize({ width, height: 800 });
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    const check = async (name: string, last: string, best: string) => {
      await metric(page, name).click();
      await expect(page.locator(".statsStatFigure")).toHaveText([last, best]);
      expect(Math.max(...(await pastColumn(page))), `${name} ${last}`).toBeLessThanOrEqual(0);
    };
    await check("Average", "400.0", "570.0");
    await check("Peak", "400", "570");
    await check("Total", "4000", "5700");
    await pick(page, "Row");
    await check("Total", "12000", "17100");
    await pick(page, "Plank");
    await check("Total", "1:00:00", "1:06:40");
  });
}

// Each stat's figure size, unit place and the space between them.
const pair = (page: Page) =>
  page.locator(".statsStat").evaluateAll((stats) =>
    stats.map((stat) => {
      const figure = stat.querySelector(".statsStatFigure")!;
      const box = figure.getBoundingClientRect();
      const unit = stat.querySelector(".statsStatUnit")!.getBoundingClientRect();
      return {
        size: getComputedStyle(figure).fontSize,
        unitTop: unit.top,
        below: unit.top >= box.bottom,
        gap: unit.top - box.bottom,
      };
    }),
  );

const levelPair = async (page: Page, label: string) => {
  await expect(async () => {
    const [last, best] = await pair(page);
    expect(last.size, label).toBe(best.size);
    expect(Math.abs(last.unitTop - best.unitTop), label).toBeLessThanOrEqual(1);
    expect(last.below, label).toBe(best.below);
    if (last.below) expect(last.gap, label).toBeGreaterThanOrEqual(4);
    expect(Math.max(...(await pastColumn(page))), label).toBeLessThanOrEqual(0);
  }).toPass();
};

// The latest session is the lower, shorter one, so Last and Best show side by side.
for (const width of [320, 375, 768, 1280]) {
  test(`an unequal pair of stat figures reads as one at ${width}px`, async ({ page }) => {
    await page.addInitScript(
      (s) => localStorage.setItem("gym:sessions", JSON.stringify(s)),
      [
        session(30, "Lat pulldown", "100", "10"),
        session(5, "Lat pulldown", "99.5", "10"),
        session(30, "Row", "100", "10"),
        session(5, "Row", "9", "10"),
      ],
    );
    await page.setViewportSize({ width, height: 800 });
    await page.reload();
    await page.evaluate(async () => void (await document.fonts.ready));
    await expect(page.locator(".statsStatFigure")).toHaveText(["99.5", "100.0"]);
    await levelPair(page, "99.5 and 100.0");
    // The wide layout has no picker button; its list is already open.
    if (width >= 1024) await page.getByRole("option", { name: /^Row/ }).click();
    else await pick(page, "Row");
    await expect(page.locator(".statsStatFigure")).toHaveText(["9.0", "100.0"]);
    await levelPair(page, "9.0 and 100.0");
  });
}

test("stat units level again after the window is resized", async ({ page }) => {
  await page.addInitScript(
    (s) => localStorage.setItem("gym:sessions", JSON.stringify(s)),
    [session(30, "Lat pulldown", "100", "10"), session(5, "Lat pulldown", "9", "10")],
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.reload();
  await page.evaluate(async () => void (await document.fonts.ready));
  const below = () => pair(page).then((p) => p.map((s) => s.below));
  await expect.poll(below).toEqual([false, false]);
  await page.setViewportSize({ width: 375, height: 800 });
  await expect.poll(below).toEqual([true, true]);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect.poll(below).toEqual([false, false]);
});

// Weight and reps of three sessions, oldest first.
const steadyCases: Record<string, [string, string][]> = {
  "short figures": [
    ["60", "12"],
    ["70", "12"],
    ["80", "12"],
  ],
  "long figures": [
    ["900", "12"],
    ["950", "12"],
    ["999.5", "12"],
  ],
  "a PR on some metrics only": [
    ["60", "12"],
    ["80", "5"],
    ["70", "12"],
  ],
  "Best on every metric": [
    ["999.5", "30"],
    ["60", "5"],
    ["62.5", "5"],
  ],
};

// Switching metric must not move the chart, whatever the stat block holds above it.
for (const width of [320, 375, 768, 1024, 1280]) {
  test(`the chart holds still when the metric changes at ${width}px`, async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-11-20T10:00:00"));
    await page.setViewportSize({ width, height: 900 });
    for (const [name, sets] of Object.entries(steadyCases)) {
      await page.addInitScript(
        (s) => localStorage.setItem("gym:sessions", JSON.stringify(s)),
        sets.map(([weight, reps], i) => ({
          ...session(0, "Lat pulldown", weight, reps),
          id: `s${i}`,
          date: ["2026-10-03", "2026-11-04", "2026-11-05"][i],
        })),
      );
      await page.reload();
      await page.evaluate(async () => void (await document.fonts.ready));
      const tops: number[] = [];
      for (const label of ["Average", "Peak", "Total", "e1RM"]) {
        await metric(page, label).click();
        await expect(metric(page, label)).toHaveAttribute("aria-pressed", "true");
        // The units are levelled a frame after the figures change.
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        const box = await page.evaluate(() => ({
          chart: document.querySelector(".statsChart")!.getBoundingClientRect().top + scrollY,
          // The lowest thing in the stat block, which must stay clear of the chart.
          stats: Math.max(
            ...[...document.querySelectorAll(".statsRow *")].map((el) => el.getBoundingClientRect().bottom + scrollY),
          ),
        }));
        expect(box.stats, `${name}, ${label}`).toBeLessThanOrEqual(box.chart);
        tops.push(box.chart);
      }
      expect(Math.max(...tops) - Math.min(...tops), `${name}: ${tops.join(", ")}`).toBeLessThanOrEqual(1);
    }
  });
}
