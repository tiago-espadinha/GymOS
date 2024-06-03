import { expect, test, type Page } from "@playwright/test";
import { finishButton, logSet } from "../helpers/log-set";
import { restStarted } from "../helpers/rest-started";

const plan = {
  id: "p1",
  name: "Mixed day",
  desc: "",
  exercises: [
    { id: "e1", name: "Bench press", muscleGroup: "Chest" },
    { id: "e2", name: "Plank", muscleGroup: "Core", category: "calisthenics", trackingType: "time" },
    { id: "e3", name: "Side plank", muscleGroup: "Core", category: "calisthenics", trackingType: "time" },
  ],
};

test.beforeEach(async ({ page }) => {
  // Paused, so the clock only moves when a test runs it.
  await page.clock.install({ time: new Date("2026-01-05T10:00:00") });
  await page.clock.pauseAt(new Date("2026-01-05T10:00:05"));
  await page.addInitScript((p) => {
    if (!localStorage.getItem("gym:plans")) localStorage.setItem("gym:plans", JSON.stringify([p]));
  }, plan);
  await page.goto("/");
  await page.getByRole("button", { name: "Start Mixed day" }).click();
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const open = async (page: Page, name: string) => {
  if (await button(page, "All exercises").isVisible()) await button(page, "All exercises").click();
  await page.getByRole("button", { name: new RegExp(`^${name}`) }).click();
};
// Timers on any screen, hidden ones included, that are running or hold some time.
const liveTimers = (page: Page) =>
  page.evaluate(() =>
    Object.entries(localStorage)
      .filter(
        ([key, value]) =>
          key.startsWith("gym:timer:") && (JSON.parse(value).isRunning || JSON.parse(value).accumulatedMs > 0),
      )
      .map(([key]) => key),
  );
const sets = (page: Page, exercise: number) =>
  page.evaluate((i) => JSON.parse(localStorage.getItem("gym:activeSession")!).exercises[i].sets, exercise);

const holdFor = async (page: Page, name: string, ms: number) => {
  await open(page, name);
  await button(page, "Start hold").click();
  await page.clock.runFor(ms);
};

test("starting a hold ends the rest on another exercise", async ({ page }) => {
  await open(page, "Bench press");
  await logSet(page, "60", "8");
  await restStarted(page);
  await open(page, "Plank");
  await button(page, "Start hold").click();
  await expect.poll(() => liveTimers(page)).toHaveLength(1);
  expect((await liveTimers(page))[0]).toContain("-work");
  await page.clock.runFor(1_000);
  await expect(page.getByRole("button", { name: /^Rest/ })).toHaveCount(0);
});

test("Set done logs a hold running on another exercise, with the time held", async ({ page }) => {
  await holdFor(page, "Plank", 5_000);
  await open(page, "Bench press");
  await logSet(page, "60", "8");
  await restStarted(page);
  await expect.poll(() => liveTimers(page)).toHaveLength(1);
  expect(await sets(page, 1)).toMatchObject([{ duration: "5" }]);
});

test("a paused hold is logged when another hold starts, and chains no rest", async ({ page }) => {
  await holdFor(page, "Plank", 4_000);
  await button(page, "Pause").click();
  await holdFor(page, "Side plank", 1_000);
  expect(await sets(page, 1)).toMatchObject([{ duration: "4" }]);
  // The only timer left is the second hold's, not a rest after the first.
  expect(await liveTimers(page)).toEqual([`gym:timer:${(await sets(page, 2))[0].id}-work`]);
});

test("a hold under a second is dropped, not logged", async ({ page }) => {
  await holdFor(page, "Plank", 200);
  await holdFor(page, "Side plank", 1_000);
  expect((await sets(page, 1))[0].duration).toBeFalsy();
  expect(await liveTimers(page)).toHaveLength(1);
});

test("a timed set keeps the rest taken when another timer ends its rest", async ({ page }) => {
  await holdFor(page, "Plank", 5_000);
  await button(page, "Stop and log").click();
  await restStarted(page);
  await page.clock.runFor(7_000);
  await holdFor(page, "Side plank", 1_000);
  expect(await sets(page, 1)).toMatchObject([{ duration: "5", restTaken: "7" }]);
});

test("Finish ends a rest past its target; going back shows no timer", async ({ page }) => {
  await open(page, "Bench press");
  await logSet(page, "60", "8");
  await restStarted(page);
  await page.clock.runFor(90_000);
  await button(page, "All exercises").click();
  await finishButton(page).click();
  expect(await liveTimers(page)).toEqual([]);
  await button(page, "Session").click();
  await open(page, "Bench press");
  await expect(page.getByRole("timer", { name: /^Rest, \+/ })).toHaveCount(0);
  await expect(button(page, "Set done")).toBeVisible();
});

test("Finish logs a running hold before the session is saved", async ({ page }) => {
  await open(page, "Bench press");
  await logSet(page, "60", "8");
  await holdFor(page, "Plank", 6_000);
  await button(page, "All exercises").click();
  await finishButton(page).click();
  expect(await liveTimers(page)).toEqual([]);
  expect(await sets(page, 1)).toMatchObject([{ duration: "6" }]);
});

test("the last card's Finish ends the timers too", async ({ page }) => {
  await open(page, "Bench press");
  await logSet(page, "60", "8");
  await restStarted(page);
  await open(page, "Side plank");
  await page.getByRole("button", { name: "Finish session" }).click();
  expect(await liveTimers(page)).toEqual([]);
});
