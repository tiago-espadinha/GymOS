import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { logSet } from "../helpers/log-set";
import { restStarted } from "../helpers/rest-started";
import { cuts, fakeAudio, tones } from "../helpers/fake-audio";

const plans = [
  { id: "p1", name: "Push day", desc: "", exercises: [{ id: "e1", name: "Bench press", muscleGroup: "Chest" }] },
  {
    id: "p2",
    name: "Core day",
    desc: "",
    exercises: [{ id: "e2", name: "Plank", muscleGroup: "Core", category: "calisthenics", trackingType: "time" }],
  },
];

const start = async (page: Page, prefs: object, plan = "Push day", exercise = /^Bench press/) => {
  await page.clock.install({ time: new Date("2026-01-05T10:00:00") });
  await page.clock.pauseAt(new Date("2026-01-05T10:00:05"));
  await fakeAudio(page);
  await page.addInitScript(
    ([p, stored]) => {
      if (!localStorage.getItem("gym:plans")) localStorage.setItem("gym:plans", p);
      if (!localStorage.getItem("gym:timerPrefs")) localStorage.setItem("gym:timerPrefs", stored);
    },
    [JSON.stringify(plans), JSON.stringify(prefs)],
  );
  await page.goto("/");
  await page.getByRole("button", { name: `Start ${plan}` }).click();
  await page.getByRole("button", { name: exercise }).click();
};

const count = async (page: Page) => (await tones(page)).length;
const rest = (page: Page) => page.getByRole("timer", { name: /^Rest/ });

// A 60 s rest, run just past its target with Repeat on.
const repeatingRest = async (page: Page) => {
  await start(page, { repeatSound: true });
  await logSet(page, "60", "8");
  await restStarted(page);
  await page.clock.runFor(63_000);
  expect(await count(page)).toBeGreaterThan(1);
};

const expectNoMore = async (page: Page) => {
  const heard = await count(page);
  await page.clock.runFor(10_000);
  expect(await count(page)).toBe(heard);
};

test("with Repeat on a finished rest sounds again and again, for 30 seconds", async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(window, { buzzes: 0 });
    Object.defineProperty(navigator, "vibrate", {
      configurable: true,
      value: () => ++(window as unknown as { buzzes: number }).buzzes > 0,
    });
  });
  await start(page, { repeatSound: true });
  await logSet(page, "60", "8");
  await restStarted(page);
  await page.clock.runFor(100_000);
  expect(await count(page)).toBe(25);
  // The sound repeats; the buzz does not.
  expect(await page.evaluate(() => (window as unknown as { buzzes: number }).buzzes)).toBe(1);
});

test("a tap anywhere cuts the sound and ends the repeats; the rest runs on", async ({ page }) => {
  await repeatingRest(page);
  const before = await cuts(page);
  await page.getByRole("heading", { name: "Bench press" }).click();
  expect(await cuts(page)).toBe(before + 1);
  await expectNoMore(page);
  await expect(rest(page)).toContainText("+0:");
});

test("a key press silences it too", async ({ page }) => {
  await repeatingRest(page);
  await page.keyboard.press("Shift");
  await expectNoMore(page);
});

// Without a tap or key press, so only the timer's own stop can end the repeats.
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).dispatchEvent("click");

test("End rest ends the repeats", async ({ page }) => {
  await repeatingRest(page);
  await press(page, "End rest");
  await expect(rest(page)).toHaveCount(0);
  await expectNoMore(page);
});

test("a longer target ends the repeats, and the sound comes back at the new one", async ({ page }) => {
  await repeatingRest(page);
  await page.getByRole("button", { name: /^\+/ }).dispatchEvent("click");
  await expect(rest(page)).not.toContainText("+0:");
  await expectNoMore(page);
  const heard = await count(page);
  await page.clock.runFor(30_000);
  expect(await count(page)).toBeGreaterThan(heard);
});

const plank = (page: Page, prefs: object) => start(page, prefs, "Core day", /^Plank/);

test("starting the next hold clears a finished rest and its repeats", async ({ page }) => {
  await plank(page, { repeatSound: true });
  await page.getByRole("button", { name: "Start hold" }).click();
  await page.clock.runFor(20_000);
  await restStarted(page);
  await page.clock.runFor(33_000);
  await expect(rest(page)).toContainText("+0:");
  await press(page, "Start hold now");
  await expect(rest(page)).toHaveCount(0);
  await expectNoMore(page);
});

test("removing the set that is resting ends the repeats", async ({ page }) => {
  await plank(page, { repeatSound: true });
  await page.getByRole("button", { name: "Start hold" }).click();
  await page.clock.runFor(20_000);
  await press(page, "End rest");
  // The table stays up during a rest only when a set was being edited as the hold ended.
  await page.getByRole("button", { name: "Start hold" }).click();
  await page.getByRole("button", { name: "Edit set 1" }).click();
  await page.clock.runFor(20_000);
  await restStarted(page);
  await page.clock.runFor(33_000);
  const heard = await count(page);
  await page.clock.runFor(2_400);
  expect(await count(page)).toBeGreaterThan(heard);
  await page.getByRole("button", { name: "Edit set 2" }).dispatchEvent("click");
  await press(page, "Delete set 2");
  await expect(rest(page)).toHaveCount(0);
  await expectNoMore(page);
});

test("Finish ends the repeats", async ({ page }) => {
  await repeatingRest(page);
  await page
    .getByRole("button", { name: /^Finish/ })
    .first()
    .dispatchEvent("click");
  await expectNoMore(page);
});

test("a typed longer target ends the repeats", async ({ page }) => {
  await repeatingRest(page);
  const target = page.getByRole("textbox", { name: "Timer target" });
  // No tap or key press, so only the new target can end the repeats.
  await target.evaluate((el: HTMLInputElement) => el.focus());
  await target.fill("500");
  await target.evaluate((el: HTMLInputElement) => el.blur());
  await expect(rest(page)).not.toContainText("+0:");
  await expectNoMore(page);
});

test("discarding the session ends the repeats", async ({ page }) => {
  await repeatingRest(page);
  await page.getByRole("button", { name: "All exercises" }).dispatchEvent("click");
  await page.getByRole("button", { name: "Session actions" }).dispatchEvent("click");
  await page.getByRole("button", { name: /^Discard/ }).dispatchEvent("click");
  const confirm = page.getByRole("alertdialog").getByRole("button", { name: /^Discard/ });
  if (await confirm.count()) await confirm.dispatchEvent("click");
  await expect(page.getByRole("region", { name: "New session" })).toBeVisible();
  await expectNoMore(page);
});

test("Stop and log ends the repeats of a hold running over", async ({ page }) => {
  await plank(page, { repeatSound: true, restAfterHolds: false });
  await page.getByRole("button", { name: "Start hold" }).click();
  await page.clock.runFor(20_000);
  expect(await count(page)).toBeGreaterThan(1);
  await page.getByRole("button", { name: /^Stop and log/ }).dispatchEvent("click");
  await expectNoMore(page);
});

test("Pause ends the repeats of a hold running over", async ({ page }) => {
  await plank(page, { repeatSound: true, restAfterHolds: false });
  await page.getByRole("button", { name: "Start hold" }).click();
  await page.clock.runFor(20_000);
  expect(await count(page)).toBeGreaterThan(1);
  await press(page, "Pause");
  await expectNoMore(page);
});

test("a hold that chains into a rest plays one pass, uncut", async ({ page }) => {
  await plank(page, { repeatSound: true, sound: "chime" });
  await page.getByRole("button", { name: "Start hold" }).click();
  const before = await cuts(page);
  await page.clock.runFor(20_000);
  await expect(rest(page)).toBeVisible();
  expect(await tones(page)).toEqual([523, 659, 784, 1047]);
  expect(await cuts(page)).toBe(before);
});

test("a rest that passed its target while the app was closed stays silent", async ({ page }) => {
  await start(page, { repeatSound: true });
  await logSet(page, "60", "8");
  await restStarted(page);
  await page.goto("about:blank");
  await page.clock.fastForward(90_000);
  await page.goto("/");
  await page.getByRole("button", { name: /^Bench press/ }).click();
  await expect(rest(page)).toContainText("+0:");
  await page.clock.runFor(5_000);
  expect(await tones(page)).toEqual([]);
});

test("a rest reloaded before its target still sounds at it", async ({ page }) => {
  await start(page, {});
  await logSet(page, "60", "8");
  await restStarted(page);
  await page.reload();
  await page.getByRole("button", { name: /^Bench press/ }).click();
  await page.clock.runFor(61_000);
  expect(await tones(page)).toEqual([880]);
});

const openSettings = async (page: Page) => {
  await fakeAudio(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
};
const row = (page: Page) => page.getByRole("button", { name: /^Timer sound/ });
const sheet = (page: Page) => page.getByRole("dialog", { name: "Timer sound" });
const option = (page: Page, name: string) => sheet(page).getByRole("option", { name });
const toggle = (page: Page, name: string) => page.getByRole("switch", { name: new RegExp(`^${name}`) });
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("gym:timerPrefs") ?? "null"));
const wait = (page: Page, ms: number) => page.waitForTimeout(ms);

test("picking a sound plays it once, stores it and keeps the sheet open", async ({ page }) => {
  await openSettings(page);
  await expect(row(page)).toContainText("Beep");
  await row(page).click();
  await option(page, "Chime").click();
  expect(await tones(page)).toEqual([523, 659, 784, 1047]);
  await expect(option(page, "Chime")).toHaveAttribute("aria-selected", "true");
  expect((await stored(page)).sound).toBe("chime");
  await wait(page, 1_500);
  expect(await count(page)).toBe(4);
  await sheet(page).getByRole("button", { name: "Close" }).click();
  await expect(row(page)).toContainText("Chime");
  await page.reload();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(row(page)).toContainText("Chime");
});

test("with Repeat on a preview repeats until the sheet closes", async ({ page }) => {
  await openSettings(page);
  await expect(toggle(page, "Repeat sound")).toHaveAttribute("aria-checked", "false");
  await toggle(page, "Repeat sound").click();
  await row(page).click();
  await option(page, "Beep").click();
  await expect.poll(() => count(page)).toBeGreaterThan(1);
  await page.keyboard.press("Escape");
  await expect(sheet(page)).toHaveCount(0);
  const heard = await count(page);
  await wait(page, 1_500);
  expect(await count(page)).toBe(heard);
});

test("the Repeat switch sits between the Sound switch and the sound row", async ({ page }) => {
  await openSettings(page);
  const top = async (control: Locator) => (await control.boundingBox())!.y;
  const repeat = await top(toggle(page, "Repeat sound"));
  expect(await top(toggle(page, "Sound"))).toBeLessThan(repeat);
  expect(repeat).toBeLessThan(await top(row(page)));
});

test("with Sound off there is no sound row or Repeat switch", async ({ page }) => {
  await openSettings(page);
  await toggle(page, "Sound").click();
  await expect(row(page)).toHaveCount(0);
  await expect(toggle(page, "Repeat sound")).toHaveCount(0);
});

test("a refused pick leaves the sound as it was and says so inside the sheet", async ({ page }) => {
  await openSettings(page);
  await row(page).click();
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new Error("full");
    };
  });
  await option(page, "Bell").click();
  await expect(sheet(page).getByRole("alert")).toContainText("refused to store your timer choice");
  await expect(option(page, "Beep")).toHaveAttribute("aria-selected", "true");
});

test("the sound sheet has no detectable WCAG A/AA violations, and its row is a 44px target", async ({ page }) => {
  await openSettings(page);
  expect((await row(page).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const scan = async () =>
    (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations;
  expect(await scan()).toEqual([]);
  await row(page).click();
  await expect(sheet(page)).toBeVisible();
  expect(await scan()).toEqual([]);
});
