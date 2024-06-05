import { expect, test, type Locator, type Page } from "@playwright/test";
import { logSet } from "../helpers/log-set";

// A set's tick fills from the left in 150 ms, a toast rises and fades in over 150 ms and out over
// 120 ms, and a removed row folds away in 180 ms. The suite default is reduced motion, so the motion
// cases opt in; durations are slowed where a frame has to be read.

const plan = {
  id: "p1",
  name: "Push day",
  desc: "",
  exercises: [
    { id: "e1", name: "Bench press", muscleGroup: "Chest" },
    { id: "e2", name: "Overhead press", muscleGroup: "Shoulders" },
  ],
};
const slow = (page: Page) =>
  page.addStyleTag({
    content: ":root { --motion-tick: 4s; --motion-toast-in: 4s; --motion-toast-out: 4s; --motion-fold: 4s }",
  });

const startSession = async (page: Page) => {
  await page.addInitScript((p) => {
    if (!localStorage.getItem("gym:plans")) localStorage.setItem("gym:plans", JSON.stringify([p]));
  }, plan);
  await page.goto("/");
  await page.getByRole("button", { name: "Start Push day" }).click();
};
const scaleOf = (page: Page, selector: string) =>
  page.evaluate(
    (sel) => new DOMMatrix(getComputedStyle(document.querySelector(sel)!, "::before").transform).a,
    selector,
  );

const openForm = async (page: Page) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create New" }).click();
  await page.getByLabel("Exercise 1 name").fill("Row");
  await page.getByRole("button", { name: "Add exercise" }).click();
  await page.getByLabel("Exercise 2 name").fill("Curl");
};

// Plans with Push day just archived and its toast at rest. Slowed first: slowing a risen toast
// would set it rising again.
const archivePushDay = async (page: Page) => {
  await page.addInitScript(
    (p) => localStorage.setItem("gym:plans", JSON.stringify(p)),
    [plan, { ...plan, id: "p2", name: "Pull day" }, { ...plan, id: "p3", name: "Leg day" }],
  );
  await page.goto("/");
  await slow(page);
  await archive(page, "Push day");
  await expect(page.getByRole("status")).toHaveText(/Push day archived/);
  await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
};
const archive = async (page: Page, name: string) => {
  await page.getByRole("button", { name: `More actions for ${name}` }).click();
  await page.getByRole("button", { name: /Archive plan/ }).click();
};
const expectSameBox = async (copy: Locator, box: { x: number; y: number; width: number; height: number }) => {
  const now = (await copy.boundingBox())!;
  for (const side of ["x", "y", "width", "height"] as const) expect(Math.abs(now[side] - box[side])).toBeLessThan(1);
};

// What the selected, switched-on and error states look like, control by control.
const looks = (row: Locator) =>
  row.evaluate((el) =>
    Array.from(
      el.querySelectorAll(".segmented__segment, .switch__track, .switch__thumb, .switch__state, .exerciseNameInput"),
      (n) => {
        const css = getComputedStyle(n);
        return [
          n.textContent,
          css.backgroundColor,
          css.color,
          css.borderTopColor,
          css.borderBottomColor,
          css.transform,
        ].join(" | ");
      },
    ),
  );

test.describe("with motion allowed", () => {
  test.use({ reducedMotion: "no-preference" });

  test("a set logged on the exercise screen fills its tick when the list returns", async ({ page }) => {
    await startSession(page);
    await page.getByRole("button", { name: /^Bench press/ }).click();
    await logSet(page, "60", "8");
    await slow(page);
    await page.getByRole("button", { name: "All exercises" }).click();
    const tick = page.locator(".set-ticks__tick--fill");
    await expect(tick).toHaveCount(1);
    expect(await scaleOf(page, ".set-ticks__tick--fill")).toBeLessThan(1);
    await expect(page.getByRole("img", { name: /^1 of \d+ sets done/ })).toBeVisible();
  });

  test("ticks already done when the list shows do not animate", async ({ page }) => {
    await startSession(page);
    await page.getByRole("button", { name: /^Bench press/ }).click();
    await logSet(page, "60", "8");
    await page.getByRole("button", { name: "All exercises" }).click();
    await page.getByRole("button", { name: /^Overhead press/ }).click();
    await page.getByRole("button", { name: "All exercises" }).click();
    await expect(page.locator(".set-ticks__tick--fill")).toHaveCount(0);
  });

  test("a toast rises 16 px while fading in, and a copy fades out when it goes", async ({ page }) => {
    await openForm(page);
    // An unnamed exercise after Save: removing it clears the error summary, Undo brings it back.
    await page.getByLabel("Name", { exact: true }).fill("Pull");
    await page.getByLabel("Exercise 2 name").fill("");
    await page.getByRole("button", { name: "Save plan" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await slow(page);
    await page.getByRole("button", { name: "Remove exercise 2" }).click();
    const toast = page.getByRole("status").filter({ hasText: "Exercise 2 removed" });
    await expect(toast).toBeVisible();
    const matrix = await toast.evaluate((el) => {
      const css = getComputedStyle(el);
      return { opacity: Number(css.opacity), y: new DOMMatrix(css.transform).f };
    });
    expect(matrix.opacity).toBeLessThan(1);
    expect(matrix.y).toBeGreaterThan(0);
    expect(matrix.y).toBeLessThanOrEqual(16);
    // Once up, it stands at least --space-3 (12 px) above Save plan.
    await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
    await expect(page.locator('.createPlanFormList > li[aria-hidden="true"]')).toHaveCount(0);
    const [pill, save] = [
      (await toast.boundingBox())!,
      (await page.getByRole("button", { name: "Save plan" }).boundingBox())!,
    ];
    expect(save.y - (pill.y + pill.height)).toBeGreaterThanOrEqual(11.9);

    await toast.getByRole("button", { name: "Undo" }).click();
    await expect(toast).toHaveCount(0);
    const ghost = page.locator('body > .toast[aria-hidden="true"]');
    await expect(ghost).toHaveCount(1);
    await expect(ghost.getByRole("button")).toHaveCount(0);
    // It fades where the toast stood, though the returning error summary takes that place.
    await expect(page.getByRole("alert")).toBeVisible();
    expect((await page.getByRole("alert").boundingBox())!.y).toBeLessThan(pill.y + pill.height);
    expect(Math.abs((await ghost.boundingBox())!.y - pill.y)).toBeLessThan(1);
    // Read half way through the 4 s fade: until its first frame the copy is still fully opaque.
    const faded = await ghost.evaluate((el) => {
      el.getAnimations().forEach((a) => {
        a.pause();
        a.currentTime = 2000;
      });
      return Number(getComputedStyle(el).opacity);
    });
    expect(faded).toBeLessThan(1);
  });

  // Removing the unnamed exercise clears the error summary under the toast in the same commit.
  for (const [width, height] of [
    [375, 812],
    [768, 1024],
    [1280, 800],
  ]) {
    test(`a replaced toast fades from where it stood at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openForm(page);
      await page.getByLabel("Name", { exact: true }).fill("Pull");
      await page.getByRole("button", { name: "Add exercise" }).click();
      await page.getByLabel("Exercise 3 name").fill("Dip");
      await slow(page);
      await page.getByRole("button", { name: "Remove exercise 3" }).click();
      await page.getByRole("button", { name: /^Row/ }).click();
      await page.getByLabel("Exercise 1 name").fill("");
      await page.getByRole("button", { name: "Save plan" }).click();
      await expect(page.getByRole("alert")).toBeVisible();
      await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
      // The first scroll position where a tap reaches Remove. Not a locator click, which may scroll
      // again after the toast's place is read.
      const tap = await page.getByRole("button", { name: "Remove exercise 1" }).evaluate((button) => {
        for (let top = 0; top <= document.documentElement.scrollHeight; top += 8) {
          window.scrollTo(0, top);
          const box = button.getBoundingClientRect();
          const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
          if (document.elementFromPoint(x, y) === button) return { x, y };
        }
        throw new Error("Remove is never tappable");
      });
      const live = (await page.getByRole("status").boundingBox())!;
      await page.mouse.click(tap.x, tap.y);
      const ghost = page.locator('.createPlanFormBar > .toast[aria-hidden="true"]');
      await expect(ghost).toHaveCount(1);
      await expect(page.getByRole("status")).toHaveText(/Exercise 1 removed/);
      expect(Math.abs((await ghost.boundingBox())!.y - live.y)).toBeLessThan(1);
      // The new toast stands elsewhere, so the copy did not just take the current place.
      await page.evaluate(() =>
        document
          .getAnimations()
          .filter((a) => a instanceof CSSAnimation)
          .forEach((a) => a.finish()),
      );
      expect((await page.getByRole("status").boundingBox())!.y - live.y).toBeGreaterThan(1);
    });
  }

  for (const [width, height] of [
    [375, 812],
    [768, 1024],
    [1280, 800],
  ]) {
    test(`a replaced toast fades under the new one and Save at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openForm(page);
      await page.getByRole("button", { name: "Add exercise" }).click();
      await slow(page);
      await page.getByRole("button", { name: "Remove exercise 3" }).click();
      await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
      await page.getByRole("button", { name: /^Row/ }).click();
      await page.getByRole("button", { name: "Remove exercise 1" }).click();
      const ghost = page.locator('.toast[aria-hidden="true"]');
      await expect(ghost).toHaveCount(1);
      await expect(page.getByRole("status")).toHaveText(/Exercise 1 removed/);
      await page.evaluate(() =>
        document
          .getAnimations()
          .filter((a) => a instanceof CSSAnimation)
          .forEach((a) => a.finish()),
      );
      const paint = await ghost.evaluate((el: HTMLElement) => {
        // The copy takes no taps; let hit testing see it, so it reports the paint order.
        el.inert = false;
        el.style.pointerEvents = "auto";
        const centre = (target: Element) => {
          const box = target.getBoundingClientRect();
          return [box.x + box.width / 2, box.y + box.height / 2] as const;
        };
        const onTop = (target: Element) => target.contains(document.elementFromPoint(...centre(target)));
        const live = document.querySelector('[role="status"]')!;
        const save = document.querySelector('.createPlanFormBar button[type="submit"]')!;
        const stack = document.elementsFromPoint(...centre(el));
        const overBar = stack.includes(el) && stack.indexOf(el) < stack.indexOf(save.parentElement!);
        const toast = onTop(live);
        // Moved over Save, which it does not reach from the toast's place.
        el.style.top = `${save.getBoundingClientRect().top}px`;
        return { overBar, toast, save: onTop(save) };
      });
      // Over the bar's black fill, so the fade still shows.
      expect(paint).toEqual({ overBar: true, toast: true, save: true });
    });
  }

  test("a toast closed with the form still fades out", async ({ page }) => {
    await openForm(page);
    await slow(page);
    await page.getByRole("button", { name: "Remove exercise 2" }).click();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("form")).toHaveCount(0);
    await expect(page.locator('body > .toast[aria-hidden="true"]')).toHaveCount(1);
  });

  test("a toast that times out fades from where it is, not from where an earlier click found it", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await openForm(page);
    await page.getByRole("button", { name: "Remove exercise 2" }).click();
    await slow(page);
    const toast = page.getByRole("status");
    await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
    const atClick = (await toast.boundingBox())!.y;
    // Save without a plan name keeps the toast and pushes it up with the error summary.
    await page.getByRole("button", { name: "Save plan" }).click();
    await page.mouse.move(0, 0);
    const live = (await toast.boundingBox())!.y;
    expect(Math.abs(live - atClick)).toBeGreaterThan(1);
    const ghost = page.locator('body > .toast[aria-hidden="true"]');
    await expect(ghost).toHaveCount(1, { timeout: 10_000 });
    expect(Math.abs((await ghost.boundingBox())!.y - live)).toBeLessThan(1);
  });

  for (const [width, height] of [
    [375, 812],
    [768, 1024],
    [1280, 800],
  ]) {
    test(`a replaced archive toast fades under the new one at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await archivePushDay(page);
      const old = (await page.getByRole("status").boundingBox())!;
      await archive(page, "Pull day");
      const ghost = page.locator('.toast[aria-hidden="true"]');
      await expect(ghost).toHaveCount(1);
      await expect(page.getByRole("status")).toHaveText(/Pull day archived/);
      await expectSameBox(ghost, old);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator('.sheet[aria-hidden="true"], .sheetBackdrop[aria-hidden="true"]')).toHaveCount(0);
      await page.evaluate(() =>
        document
          .getAnimations()
          .filter((a) => a instanceof CSSAnimation)
          .forEach((a) => a.finish()),
      );
      const onTop = await ghost.evaluate((el: HTMLElement) => {
        // The copy takes no taps; let hit testing see it, so it reports the paint order.
        el.inert = false;
        el.style.pointerEvents = "auto";
        const box = el.getBoundingClientRect();
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return document.querySelector('[role="status"]')!.contains(hit)
          ? "new toast"
          : el.contains(hit)
            ? "copy"
            : "other";
      });
      expect(onTop).toBe("new toast");
    });
  }

  test("an archive toast closed by Undo fades from where it stood", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await archivePushDay(page);
    const old = (await page.getByRole("status").boundingBox())!;
    await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
    const ghost = page.locator('body > .toast[aria-hidden="true"]');
    await expect(ghost).toHaveCount(1);
    await expectSameBox(ghost, old);
  });

  test("an archive toast that times out fades from where it stood", async ({ page }) => {
    await archivePushDay(page);
    await page.mouse.move(0, 0);
    const old = (await page.getByRole("status").boundingBox())!;
    const ghost = page.locator('body > .toast[aria-hidden="true"]');
    await expect(ghost).toHaveCount(1, { timeout: 10_000 });
    await expectSameBox(ghost, old);
  });

  test("Undo during the fold puts focus on the restored row, not the copy", async ({ page }) => {
    await openForm(page);
    await slow(page);
    await page.getByRole("button", { name: "Remove exercise 2" }).click();
    await page
      .getByRole("status")
      .filter({ hasText: "Exercise 2 removed" })
      .getByRole("button", { name: "Undo" })
      .click();
    await expect(page.getByLabel("Exercise 2 name")).toBeFocused();
    await expect(page.getByLabel("Exercise 2 name")).toHaveValue("Curl");
  });

  test("a removed exercise folds away while the rows below move up", async ({ page }) => {
    await openForm(page);
    await page.getByRole("button", { name: "Add exercise" }).click();
    await page.getByLabel("Exercise 3 name").fill("Shrug");
    await page.getByRole("button", { name: /^Curl/, expanded: false }).click();
    await slow(page);
    const shrug = page.getByRole("button", { name: /^Shrug/ });
    const before = (await shrug.boundingBox())!.y;
    await page.getByRole("button", { name: "Remove exercise 2" }).click();
    const ghost = page.locator('.createPlanFormList > li[aria-hidden="true"]');
    await expect(ghost).toHaveCount(1);
    await expect(ghost.getByRole("button")).toHaveCount(0);
    await expect(page.getByRole("listitem")).toHaveCount(2);
    const during = await ghost.evaluate((el) => el.getBoundingClientRect().height);
    expect(during).toBeGreaterThan(0);
    // The next row is below the shrinking copy, then settles above where it started.
    await ghost.evaluate((el) => el.getAnimations().forEach((a) => a.finish()));
    await expect(ghost).toHaveCount(0);
    expect((await shrug.boundingBox())!.y).toBeLessThan(before);
  });

  test("the folding copy looks as the row did: segments, switch and error border", async ({ page }) => {
    await openForm(page);
    await page.getByLabel("Name", { exact: true }).fill("Pull day");
    await page.getByRole("group", { name: "Category" }).getByRole("button", { name: "Cardio" }).click();
    await expect(page.getByRole("switch", { name: /Track distance/ })).toBeChecked();
    await page.getByLabel("Exercise 2 name").fill("");
    await page.getByRole("button", { name: "Save plan" }).click();
    await expect(page.getByLabel("Exercise 2 name")).toHaveAttribute("aria-invalid", "true");
    await page.getByLabel("Exercise 2 name").blur();
    await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
    const before = await looks(page.locator(".createPlanFormList > li").nth(1));
    await slow(page);
    await page.getByRole("button", { name: "Remove exercise 2" }).click();
    const ghost = page.locator('.createPlanFormList > li[aria-hidden="true"]');
    await expect(ghost).toHaveCount(1);
    expect(await looks(ghost)).toEqual(before);
  });
  // Where the page stands when Remove is tapped: the header above the open card (the card itself for
  // the first) just under the top edge, the form's end, or that header partly or wholly above the screen.
  const removals = [
    { name: "the first exercise", n: 1, headerTop: 8 },
    { name: "a middle exercise", n: 3, headerTop: 8 },
    { name: "the last exercise", n: 16, headerTop: null },
    { name: "under a clipped header", n: 3, headerTop: -4 },
    { name: "under an off-screen header", n: 3, headerTop: -100 },
  ];
  for (const [width, height] of [
    [375, 812],
    [768, 1024],
    [1280, 800],
  ]) {
    for (const { name, n, headerTop } of removals) {
      test(`removing ${name} does not jump the page at ${width}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await openForm(page);
        // Long enough that the page keeps its scroll at 1024 tall.
        for (let i = 3; i <= 16; i++) await page.getByRole("button", { name: "Add exercise" }).click();
        const rows = page.locator(".createPlanFormList > li");
        if (n < 16)
          await rows
            .nth(n - 1)
            .getByRole("button")
            .click();
        await slow(page);
        // The row whose header takes focus: the one above, or the new first.
        const target = Math.max(0, n - 2);
        await page.evaluate(
          ({ target, headerTop }) => {
            const header = document.querySelectorAll(".createPlanFormList > li")[target];
            window.scrollTo(
              0,
              headerTop === null
                ? document.documentElement.scrollHeight
                : scrollY + header.getBoundingClientRect().top - headerTop,
            );
          },
          { target, headerTop },
        );

        // Clicked in the page: a locator click may scroll first. Read before the fold has moved far.
        const titleTop = () => page.locator(".createPlanFormTitle").evaluate((el) => el.getBoundingClientRect().top);
        const start = await titleTop();
        const moved = await page
          .getByRole("button", { name: `Remove exercise ${n}` })
          .evaluate(async (button: HTMLElement) => {
            const tops = () =>
              Array.from(
                document.querySelectorAll(".createPlanFormTitle, .createPlanFormCancel"),
                (el) => el.getBoundingClientRect().top,
              );
            const before = tops();
            button.click();
            for (let i = 0; i < 2; i++) await new Promise((r) => requestAnimationFrame(r));
            return tops().map((top, i) => top - before[i]);
          });
        const off = headerTop !== null && headerTop < 0;
        if (!off) for (const by of moved) expect(Math.abs(by)).toBeLessThan(1);

        await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
        // And it stays there once the fold is done, except at the end of the form, where the page gets shorter.
        if (!off && headerTop !== null)
          await expect.poll(async () => Math.abs((await titleTop()) - start)).toBeLessThan(1);
        const header = rows.nth(target).getByRole("button");
        await expect(header).toBeFocused();
        const box = (await header.boundingBox())!;
        expect(box.y).toBeGreaterThanOrEqual(0);
        // A header above the screen is brought just inside it, no further.
        if (off) expect(box.y).toBeLessThanOrEqual(8.5);
        expect(box.y + box.height).toBeLessThanOrEqual((await page.locator(".createPlanFormBar").boundingBox())!.y);
      });
    }
  }
});

test.describe("with reduced motion", () => {
  test("no copy is left behind", async ({ page }) => {
    await openForm(page);
    await page.getByRole("button", { name: "Remove exercise 2" }).click();
    await page
      .getByRole("status")
      .filter({ hasText: "Exercise 2 removed" })
      .getByRole("button", { name: "Undo" })
      .click();
    await expect(page.locator('body > .toast, .createPlanFormList > li[aria-hidden="true"]')).toHaveCount(0);
  });
});
