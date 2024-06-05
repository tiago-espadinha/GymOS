import { expect, test, type Page } from "@playwright/test";
import { logSet } from "../helpers/log-set";
import { restStarted } from "../helpers/rest-started";

const plan = {
  id: "p1",
  name: "Push day",
  desc: "",
  exercises: [{ id: "e1", name: "Bench press", muscleGroup: "Chest" }],
};

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-05T10:00:00") });
  await page.clock.pauseAt(new Date("2026-01-05T10:00:05"));
  await page.addInitScript((p) => {
    if (!localStorage.getItem("gym:plans")) localStorage.setItem("gym:plans", JSON.stringify([p]));
    // Counts the end-of-timer cues across reloads by the vibration, which fires once per cue.
    navigator.vibrate = () => {
      sessionStorage.setItem("cues", String(Number(sessionStorage.getItem("cues")) + 1));
      return true;
    };
  }, plan);
  await page.goto("/");
  await page.getByRole("button", { name: "Start Push day" }).click();
  await page.getByRole("button", { name: /^Bench press/ }).click();
});

const cues = (page: Page) => page.evaluate(() => Number(sessionStorage.getItem("cues")));
const rest = (page: Page) => page.getByRole("timer", { name: /^Rest/ });

const restPastTarget = async (page: Page) => {
  await logSet(page, "60", "8");
  await restStarted(page);
  await page.clock.runFor(61_000);
  await expect.poll(() => cues(page)).toBe(1);
};

test("a rest past its target does not cue again after a reload", async ({ page }) => {
  await restPastTarget(page);
  await page.reload();
  await page.getByRole("button", { name: /^Bench press/ }).click();
  await expect(rest(page)).toContainText("+0:");
  await page.clock.runFor(1_000);
  expect(await cues(page)).toBe(1);
});

test("a rest that reaches its target while the app is closed cues once on return", async ({ page }) => {
  await logSet(page, "60", "8");
  await restStarted(page);
  await page.goto("about:blank");
  await page.clock.fastForward(90_000);
  await page.goto("/");
  await page.getByRole("button", { name: /^Bench press/ }).click();
  await expect.poll(() => cues(page)).toBe(1);
});

test("a re-armed rest that reaches its new target while the app is closed cues once on return", async ({ page }) => {
  await restPastTarget(page);
  await page.getByRole("button", { name: "+15s" }).click();
  await expect(rest(page)).toContainText("00:14");
  await page.goto("about:blank");
  await page.clock.fastForward(30_000);
  await page.goto("/");
  await page.getByRole("button", { name: /^Bench press/ }).click();
  await expect.poll(() => cues(page)).toBe(2);

  await page.reload();
  await page.getByRole("button", { name: /^Bench press/ }).click();
  await expect(rest(page)).toContainText("+0:");
  await page.clock.runFor(1_000);
  expect(await cues(page)).toBe(2);
});
