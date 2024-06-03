import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { discardSession } from "../helpers/log-set";
import { restStarted } from "../helpers/rest-started";

const plan = {
  id: "p1",
  name: "Core day",
  desc: "",
  exercises: [
    { id: "e1", name: "Plank", muscleGroup: "Core", category: "calisthenics", trackingType: "time" },
    {
      id: "e2",
      name: "Rowing",
      muscleGroup: "Cardio",
      category: "cardio",
      trackingType: "time",
      trackDistance: true,
      distanceUnit: "km",
    },
  ],
};

test.beforeEach(async ({ page }) => {
  // Paused, so the clock only moves when a test fast-forwards it.
  await page.clock.install({ time: new Date("2026-01-05T10:00:00") });
  await page.clock.pauseAt(new Date("2026-01-05T10:00:05"));
  await page.addInitScript((p) => {
    if (!localStorage.getItem("gym:plans")) localStorage.setItem("gym:plans", JSON.stringify([p]));
  }, plan);
  await page.goto("/");
  await page.getByRole("button", { name: "Start Core day" }).click();
  await page.getByRole("button", { name: /^Plank/ }).click();
});

const hold = (page: Page) => page.getByRole("timer", { name: /^Hold/ });
const rest = (page: Page) => page.getByRole("timer", { name: /^Rest/ });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const target = (page: Page) => page.getByRole("textbox", { name: "Timer target" });
// Turns "Rest after holds" off for this device and reopens the exercise.
const restOff = async (page: Page) => {
  await page.evaluate(() => localStorage.setItem("gym:timerPrefs", JSON.stringify({ restAfterHolds: false })));
  await page.reload();
  await page.getByRole("button", { name: /^Plank/ }).click();
};
// Hidden exercise screens stay mounted; these look at the one on screen.
const shown = (page: Page, selector: string) => page.locator(`.exerciseScreen:not([hidden]) ${selector}`);
// The face is drawn twice (plain and on the fill); the first is the plain one.
const logged = (page: Page) => shown(page, ".setsTableValues--done");
const label = (page: Page) => shown(page, ".timerBlockTop").first();

// Height of the white fill as a share of the block.
const fillShare = (page: Page) =>
  page.evaluate(() => {
    const block = document.querySelector(".exerciseScreen:not([hidden]) .timerBlock")!.getBoundingClientRect();
    const fill = document.querySelector(".exerciseScreen:not([hidden]) .timerBlockFill")!.getBoundingClientRect();
    return fill.height / block.height;
  });

test("idle shows the category target (calisthenics: 15s) and Start hold begins the hold", async ({ page }) => {
  await expect(hold(page)).toContainText("00:15");
  await expect(label(page)).toContainText("Hold · ready");
  await expect(label(page)).toContainText("Set 1 of 1");
  expect(await fillShare(page)).toBe(0);
  await expect(shown(page, ".timerUnit").getByRole("button")).toHaveCount(0);
  await expect(target(page)).toHaveCount(0);
  await expect(page.getByRole("switch")).toHaveCount(0);
  await button(page, "Start hold").click();
  await page.clock.fastForward(5_000);
  await expect(hold(page)).toContainText("00:05");
});

test("the hold fills white in step with elapsed time", async ({ page }) => {
  await button(page, "Start hold").click();
  await page.clock.fastForward(5_000);
  await expect.poll(() => fillShare(page)).toBeCloseTo(1 / 3, 1);
  await page.clock.fastForward(5_000);
  await expect.poll(() => fillShare(page)).toBeCloseTo(2 / 3, 1);
  const fill = await shown(page, ".timerBlockFill").evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(fill).toBe("rgb(255, 255, 255)");
});

test("at the target the hold is logged and an accent rest starts; End rest saves the rest taken", async ({ page }) => {
  await button(page, "Start hold").click();
  await page.clock.fastForward(15_000);
  await expect(hold(page)).toHaveCount(0);
  await expect(rest(page)).toBeVisible();
  const fill = await shown(page, ".timerBlockFill").evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(fill).toBe("rgb(255, 178, 26)");
  await restStarted(page);
  await page.clock.fastForward(10_000);
  await button(page, "End rest").click();
  await expect(rest(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Plank" })).toBeFocused();
  await expect(logged(page)).toHaveText("00:15 · rest 00:10");
  // The next set is ready with the same target.
  await expect(hold(page)).toContainText("00:15");
});

test("Finish early records the time held, not the target", async ({ page }) => {
  await button(page, "Start hold").click();
  await page.clock.fastForward(7_000);
  await button(page, "Stop and log").click();
  await expect(rest(page)).toBeVisible();
  await button(page, "End rest").click();
  await expect(logged(page)).toHaveText("00:07 · rest 00:00");
});

test("a target chip sets the target", async ({ page }) => {
  const chips = page.getByRole("group", { name: "Target time" });
  await chips.getByRole("button", { name: "45s" }).click();
  await expect(chips.getByRole("button", { name: "45s" })).toHaveAttribute("aria-pressed", "true");
  await expect(hold(page)).toContainText("00:45");
});

test("with the rest off, past the target the block is full and the time held is logged", async ({ page }) => {
  await restOff(page);
  await button(page, "Start hold").click();
  await page.clock.fastForward(20_000);
  await expect(hold(page)).toContainText("+0:05");
  await expect(label(page)).toContainText("Hold · past target");
  await expect(page.getByText("00:15 reached").first()).toBeVisible();
  await expect.poll(() => fillShare(page)).toBe(1);
  const fill = await shown(page, ".timerBlockFill").evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(fill).toBe("rgb(255, 255, 255)");
  await expect(page.getByRole("group", { name: "Target time" })).toHaveCount(0);
  await expect(shown(page, ".timerActions").getByRole("button")).toHaveText(["Pause"]);
  await expect(target(page)).toHaveCount(0);
  await button(page, "Stop and log 00:20").click();
  await expect(rest(page)).toHaveCount(0);
  await expect(logged(page)).toHaveText("00:20");
});

test("Pause stops the clock and Resume continues it; +step lengthens the target", async ({ page }) => {
  await button(page, "Start hold").click();
  await page.clock.fastForward(4_000);
  await button(page, "Pause").click();
  await expect(label(page)).toContainText("Hold · paused");
  await expect(button(page, "Stop and log 00:04")).toBeVisible();
  await page.clock.fastForward(30_000);
  await expect(hold(page)).toContainText("00:04");
  await button(page, "Resume").click();
  await button(page, "+5s").click();
  await expect(target(page)).toHaveValue("00:20");
});

test("Stop on a paused hold drops it and goes back to ready", async ({ page }) => {
  await button(page, "Start hold").click();
  await page.clock.fastForward(4_000);
  await button(page, "Pause").click();
  await button(page, "Stop").click();
  await expect(label(page)).toContainText("Hold · ready");
  await expect(hold(page)).toContainText("00:15");
  await expect(logged(page)).toHaveCount(0);
});

test("during a chained rest the next hold shows, and Start hold now saves the rest so far", async ({ page }) => {
  await button(page, "Start hold").click();
  await page.clock.fastForward(15_000);
  await restStarted(page);
  await expect(page.getByText("Set 1 logged · 00:15")).toBeVisible();
  await expect(page.getByText("Next · Set 2 of 2")).toBeVisible();
  await expect(label(page)).toContainText("Plank · set 2 next");
  await expect(button(page, "−5s")).toBeVisible();
  await expect(page.getByRole("group", { name: "Target time" })).toBeVisible();
  await page.clock.fastForward(6_000);
  await button(page, "Start hold now").click();
  await expect(rest(page)).toHaveCount(0);
  await expect(label(page)).toContainText("Hold");
  await expect(button(page, "Pause")).toBeVisible();
  await expect(logged(page)).toHaveText("00:15 · rest 00:06");
});

test("a reload during a chained rest, then End rest, still saves the rest", async ({ page }) => {
  await button(page, "Start hold").click();
  await page.clock.fastForward(15_000);
  await restStarted(page);
  await page.clock.fastForward(4_000);
  await page.reload();
  await page.getByRole("button", { name: /^Plank/ }).click();
  await page.clock.fastForward(4_000);
  await button(page, "End rest").click();
  await expect(logged(page)).toHaveText("00:15 · rest 00:08");
  await expect(button(page, "Start hold")).toBeVisible();
});

test("cardio: the distance has a label and is saved with the set on Stop and log", async ({ page }) => {
  await button(page, "All exercises").click();
  await page.getByRole("button", { name: /^Rowing/ }).click();
  await expect(label(page)).toContainText("Effort · ready");
  await button(page, "Start effort").click();
  await expect(page.getByRole("group", { name: "Target time" })).toHaveCount(0);
  const distance = page.getByRole("textbox", { name: "Distance · set 1" });
  await distance.fill("1.2");
  await expect(page.getByText("Distance · set 1", { exact: true })).toBeVisible();
  // A distance alone does not log the set.
  await expect(logged(page)).toHaveCount(0);
  await page.clock.fastForward(30_000);
  await button(page, "Stop and log").click();
  await expect(logged(page)).toHaveText("00:30 · 1.2 km");
  await expect(page.getByRole("textbox", { name: "Distance · set 2" })).toHaveValue("");
});

test("cardio never chains a rest: past its target the effort keeps counting", async ({ page }) => {
  await button(page, "All exercises").click();
  await page.getByRole("button", { name: /^Rowing/ }).click();
  await button(page, "Start effort").click();
  await page.clock.fastForward(305_000);
  await expect(label(page)).toContainText("Effort · past target");
  await expect(rest(page)).toHaveCount(0);
});

test("cardio: a logged distance and time can be edited and survive a reload", async ({ page }) => {
  await button(page, "All exercises").click();
  await page.getByRole("button", { name: /^Rowing/ }).click();
  await button(page, "Start effort").click();
  await page.clock.fastForward(30_000);
  await button(page, "Stop and log").click();
  await button(page, "Edit set 1").click();
  await page.getByRole("textbox", { name: "Distance · set 1" }).fill("2,5");
  await page.getByRole("textbox", { name: "Time", exact: true }).fill("400");
  await button(page, "Save set 1").click();
  await expect(logged(page)).toHaveText("04:00 · 2.5 km");
  await expect(button(page, "Edit set 1")).toBeFocused();
  await page.reload();
  await page.getByRole("button", { name: /^Rowing/ }).click();
  await expect(logged(page)).toHaveText("04:00 · 2.5 km");
});

test("a running hold survives a reload and follows the real clock", async ({ page }) => {
  await button(page, "Start hold").click();
  await page.clock.fastForward(6_000);
  await page.reload();
  await page.getByRole("button", { name: /^Plank/ }).click();
  await page.clock.fastForward(1_000);
  await expect(hold(page)).toContainText("00:07");
});

test("phase changes are announced once the block is up", async ({ page }) => {
  await button(page, "Start hold").click();
  await page.clock.fastForward(500);
  await expect(page.getByRole("status").filter({ hasText: "Hold" })).toHaveText("Hold running");
});

const axeViolations = async (page: Page) => {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return results.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.html + n.any.map((a) => a.message).join())}`);
};

// Each state is reached on the paused clock, then the clock resumes because axe needs the page's timers.
const axeStates: Record<string, (page: Page) => Promise<void>> = {
  ready: async () => {},
  running: async (page) => {
    await button(page, "Start hold").click();
    await page.clock.fastForward(5_000);
  },
  paused: async (page) => {
    await button(page, "Start hold").click();
    await page.clock.fastForward(5_000);
    await button(page, "Pause").click();
  },
  "chained rest": async (page) => {
    await button(page, "Start hold").click();
    await page.clock.fastForward(15_000);
    await restStarted(page);
  },
  "past target": async (page) => {
    await restOff(page);
    await button(page, "Start hold").click();
    await page.clock.fastForward(20_000);
  },
  cardio: async (page) => {
    await button(page, "All exercises").click();
    await page.getByRole("button", { name: /^Rowing/ }).click();
    await button(page, "Start effort").click();
    await page.clock.fastForward(5_000);
  },
  "editing a set": async (page) => {
    await button(page, "Start hold").click();
    await page.clock.fastForward(7_000);
    await button(page, "Stop and log").click();
    await button(page, "End rest").click();
    await button(page, "Edit set 1").click();
  },
};

for (const [state, reach] of Object.entries(axeStates)) {
  test(`the timed set view, ${state}, has no detectable WCAG A/AA violations`, async ({ page }) => {
    await reach(page);
    await page.clock.resume();
    expect(await axeViolations(page)).toEqual([]);
  });
}

test("a hold that ends while a set is edited leaves the table and focus in place", async ({ page }) => {
  await button(page, "Start hold").click();
  await page.clock.fastForward(7_000);
  await button(page, "Stop and log").click();
  await button(page, "End rest").click();
  await button(page, "Start hold").click();
  await button(page, "Edit set 1").click();
  await page.clock.fastForward(8_000);
  await restStarted(page);
  await expect(page.getByRole("list", { name: "Sets" })).toBeVisible();
  await button(page, "Save set 1").click();
  // The rest that started meanwhile hides the table, so focus lands on the title.
  await expect(rest(page)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Plank" })).toBeFocused();
});

test('a logged hold is followed by the next hold, with no "+ Set"', async ({ page }) => {
  await button(page, "Start hold").click();
  await page.clock.fastForward(7_000);
  await button(page, "Stop and log").click();
  await button(page, "End rest").click();
  await expect(logged(page)).toHaveCount(1);
  await expect(hold(page)).toBeVisible();
  await expect(button(page, "+ Set")).toHaveCount(0);
});

test("a logged hold can be edited, cancelled and deleted", async ({ page }) => {
  await button(page, "Start hold").click();
  await page.clock.fastForward(7_000);
  await button(page, "Stop and log").click();
  await button(page, "End rest").click();
  await button(page, "Edit set 1").click();
  // A phone hides the hold while editing; the wide split keeps it in the timer half.
  const wide = page.viewportSize()!.width >= 1024;
  await expect(hold(page)).toHaveCount(wide ? 1 : 0);
  await page.getByRole("textbox", { name: "Time", exact: true }).fill("12");
  await expect(shown(page, ".setsTableRow--inverted")).toContainText("→ 00:12 · rest 00:00");
  await button(page, "Cancel").click();
  await expect(logged(page)).toHaveText("00:07 · rest 00:00");
  await expect(hold(page)).toBeVisible();
  await button(page, "Edit set 1").click();
  await page.getByRole("textbox", { name: "Time", exact: true }).fill("0");
  await expect(button(page, "Save set 1")).toBeDisabled();
  await button(page, "Delete set 1").click();
  await expect(logged(page)).toHaveCount(0);
});

test("editing a saved timed session keeps its last set and offers no hold", async ({ page }) => {
  await button(page, "Start hold").click();
  await page.clock.fastForward(7_000);
  await button(page, "Stop and log").click();
  await button(page, "End rest").click();
  await button(page, "All exercises").click();
  await page.getByRole("button", { name: "Finish session" }).click();
  await page.getByRole("button", { name: "Save session" }).click();
  // Imported or older sets carry no "completed" flag.
  await page.evaluate(() => {
    const sessions = JSON.parse(localStorage.getItem("gym:sessions")!);
    for (const s of sessions) for (const e of s.exercises) for (const set of e.sets) delete set.completed;
    localStorage.setItem("gym:sessions", JSON.stringify(sessions));
  });
  await page.reload();
  await page.getByRole("button", { name: /^Edit/ }).first().click();
  await page.getByRole("button", { name: /^Plank/ }).click();
  await expect(page.getByRole("textbox", { name: "Set 1 time" })).toHaveValue("00:07");
  await expect(hold(page)).toHaveCount(0);
});

test("discarding a session forgets a hold in progress", async ({ page }) => {
  await button(page, "Start hold").click();
  await page.clock.fastForward(3_000);
  await button(page, "All exercises").click();
  await discardSession(page);
  const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.endsWith("-work")));
  expect(keys).toEqual([]);
});

test("the minus button stops at the smallest step so a hold always has a target", async ({ page }) => {
  await button(page, "Start hold").click();
  await button(page, "−5s").click();
  await button(page, "−5s").click();
  await expect(target(page)).toHaveValue("00:05");
  await expect(button(page, "−5s")).toBeDisabled();
});

test("removing a logged hold never gives two sets the same id", async ({ page }) => {
  const holdFor = async (ms: number) => {
    await button(page, "Start hold").click();
    await page.clock.fastForward(ms);
    await button(page, "Stop and log").click();
    await button(page, "End rest").click();
  };
  const deleteSet = async (n: number) => {
    await button(page, `Edit set ${n}`).click();
    await button(page, `Delete set ${n}`).click();
  };
  // Each target is the last hold, so shorter holds keep Finish in reach.
  await holdFor(5_000);
  await holdFor(4_000);
  await deleteSet(1);
  await holdFor(3_000);
  await expect(logged(page)).toHaveText(["00:04 · rest 00:00", "00:03 · rest 00:00"]);
  const ids = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("gym:activeSession")!).exercises[0].sets.map((s: { id: string }) => s.id),
  );
  expect(new Set(ids).size).toBe(ids.length);
});

test('"Other" takes a typed target; typing a preset selects its chip, and tapping one closes the field', async ({
  page,
}) => {
  const chips = page.getByRole("group", { name: "Target time" });
  await expect(chips.getByRole("button")).toHaveText(["15s", "30s", "45s", "1m", "Other"]);
  const other = page.getByRole("textbox", { name: "Other target" });
  await expect(other).toHaveCount(0);

  await chips.getByRole("button", { name: "Other" }).click();
  await expect(other).toBeFocused();
  await other.fill("115");
  await other.press("Enter");
  await expect(chips.getByRole("button", { name: "Other" })).toHaveAttribute("aria-pressed", "true");
  await expect(other).toHaveValue("01:15");
  await expect(hold(page)).toContainText("01:15");

  await other.fill("45");
  await other.press("Enter");
  await expect(chips.getByRole("button", { name: "45s" })).toHaveAttribute("aria-pressed", "true");
  await chips.getByRole("button", { name: "1m" }).click();
  await expect(other).toHaveCount(0);

  // Tapping Other and leaving without typing keeps the preset selected.
  await chips.getByRole("button", { name: "Other" }).click();
  await other.blur();
  await expect(chips.getByRole("button", { name: "1m" })).toHaveAttribute("aria-pressed", "true");

  // Typing the time already set selects its chip too.
  await chips.getByRole("button", { name: "Other" }).click();
  await other.fill("100");
  await other.press("Enter");
  await expect(chips.getByRole("button", { name: "1m" })).toHaveAttribute("aria-pressed", "true");
  await expect(other).toHaveValue("01:00");
});

test("a last hold that matches no chip is the next target, shown as Other", async ({ page }) => {
  await button(page, "Start hold").click();
  await page.clock.fastForward(7_000);
  await button(page, "Stop and log").click();
  await button(page, "End rest").click();
  const other = page.getByRole("textbox", { name: "Other target" });
  await expect(other).toHaveValue("00:07");
  await expect(other).not.toBeFocused();
  await expect(page.getByRole("group", { name: "Target time" }).getByRole("button", { name: "Other" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("a target typed below the time held ends the hold and starts the rest", async ({ page }) => {
  await button(page, "Start hold").click();
  await page.clock.fastForward(10_000);
  await target(page).fill("5");
  await expect(hold(page)).toContainText("00:10");
  await target(page).press("Enter");
  await expect(rest(page)).toBeVisible();
  await expect(page.getByText("Set 1 logged · 00:10")).toBeVisible();
});
