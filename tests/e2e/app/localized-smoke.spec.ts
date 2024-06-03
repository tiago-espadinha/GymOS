import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// The app in Spanish and in European Portuguese passes axe, and at 320px (and 375px) no tab label,
// button or heading is clipped, broken mid-word or overlapped.

const plan = {
  id: "p1",
  name: "Pull",
  desc: "",
  exercises: [
    { id: "e1", name: "Press banca", muscleGroup: "Chest", category: "strength", trackingType: "reps" },
    { id: "e2", name: "Plancha", muscleGroup: "Core", category: "calisthenics", trackingType: "time" },
  ],
};
const session = {
  id: "s1",
  planId: "p1",
  planName: "Pull",
  date: "2026-11-28",
  notes: "",
  exercises: [
    {
      ...plan.exercises[0],
      sets: [
        { id: "a", weight: "82.5", reps: "8" },
        { id: "b", weight: "85", reps: "6" },
      ],
    },
  ],
};

const open = async (page: Page, lang: string, width: number) => {
  await page.setViewportSize({ width, height: 800 });
  await page.addInitScript(
    ([p, s, l]) => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("gym:plans", JSON.stringify([p]));
      localStorage.setItem("gym:sessions", JSON.stringify([s]));
      localStorage.setItem("gym:lang", JSON.stringify(l));
    },
    [plan, session, lang] as const,
  );
  await page.goto("/");
};

const tab = (page: Page, i: number) => page.locator("nav.tab-bar button").nth(i);

const axe = async (page: Page, where: string) => {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => `${where}: ${v.id} (${v.nodes.length})`)).toEqual([]);
};

/** Problems in what is on screen now: clipped or mid-word broken text, overlapping buttons, a sideways scroll. */
const fitProblems = (page: Page, where: string) =>
  page.evaluate((where) => {
    const problems: string[] = [];
    const name = (el: Element) =>
      `${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]} "${(el.textContent ?? "").trim().slice(0, 30)}"`;
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && s.visibility !== "hidden" && s.display !== "none";
    };
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth)
      problems.push(`${where}: the page scrolls sideways (${root.scrollWidth} > ${root.clientWidth})`);

    // An open sheet covers the page: only it is on screen for the user.
    const scope = document.querySelector("[role=dialog]") ?? document;
    const texts = [...scope.querySelectorAll("button, [role=tab], h1, h2, h3, label, summary")].filter(visible);
    for (const el of texts) {
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== "inline")
        problems.push(`${where}: clipped ${name(el)}`);
      const r = el.getBoundingClientRect();
      if (r.left < -0.5 || r.right > root.clientWidth + 0.5) problems.push(`${where}: off screen ${name(el)}`);
      // A word split over two lines was broken mid-word.
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent ?? "";
        for (const m of text.matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(node, m.index ?? 0);
          range.setEnd(node, (m.index ?? 0) + m[0].length);
          const lines = new Set([...range.getClientRects()].map((q) => Math.round(q.top)));
          if (lines.size > 1) problems.push(`${where}: "${m[0]}" breaks mid-word in ${name(el)}`);
        }
      }
    }
    // Buttons in a fixed or sticky layer (tab bar, sheet, save bar) are only compared with their own layer:
    // the page scrolls under them.
    const layer = (el: Element) => {
      for (let e: Element | null = el; e; e = e.parentElement)
        if (/fixed|sticky/.test(getComputedStyle(e).position)) return e;
      return null;
    };
    const buttons = [...scope.querySelectorAll("button")].filter(visible);
    for (let i = 0; i < buttons.length; i++) {
      for (let j = i + 1; j < buttons.length; j++) {
        if (buttons[i].contains(buttons[j]) || buttons[j].contains(buttons[i])) continue;
        if (layer(buttons[i]) !== layer(buttons[j])) continue;
        const a = buttons[i].getBoundingClientRect();
        const b = buttons[j].getBoundingClientRect();
        const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (x > 1 && y > 1) problems.push(`${where}: ${name(buttons[i])} overlaps ${name(buttons[j])}`);
      }
    }
    return problems;
  }, where);

const words = {
  es: { createNew: "Crear nuevo", start: "Empezar" },
  pt: { createNew: "Criar novo", start: "Começar" },
};

for (const lang of ["es", "pt"] as const) {
  for (const width of [320, 375]) {
    test(`${lang} at ${width}px: every screen fits and passes axe`, async ({ page }) => {
      await open(page, lang, width);
      const problems: string[] = [];
      const check = async (where: string) => {
        problems.push(...(await fitProblems(page, `${lang}/${width} ${where}`)));
      };
      await expect(page.locator("nav.tab-bar")).toBeVisible();
      await check("plans");
      await axe(page, `${lang} plans`);

      // The labels stand apart: at least --space-3 (12 px) between neighbours.
      const gaps = await page.locator("nav.tab-bar button").evaluateAll((tabs) => {
        const ends = tabs.map((node) => {
          const range = document.createRange();
          range.selectNodeContents(node);
          const { left, right } = range.getBoundingClientRect();
          return { left, right };
        });
        return ends.slice(1).map((e, i) => e.left - ends[i].right);
      });
      for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(12);

      await page.getByRole("button", { name: words[lang].createNew }).click();
      await check("new plan form");
      await axe(page, `${lang} new plan form`);
      await page.locator(".createPlanFormCancel").click();

      await page.getByRole("button", { name: /Pull/ }).first().click();
      await check("plan");
      await tab(page, 0).click();

      await tab(page, 1).click();
      await check("log");
      await axe(page, `${lang} log`);

      await tab(page, 2).click();
      await check("stats");
      await axe(page, `${lang} stats`);

      await tab(page, 3).click();
      await check("settings");
      await axe(page, `${lang} settings`);
      await page.locator(".settingsChoice").click();
      await check("language sheet");
      await axe(page, `${lang} language sheet`);

      await page.locator(".sheet__cancel").click();
      await tab(page, 1).click();
      await page.getByRole("button", { name: words[lang].start }).click();
      await check("session");
      await axe(page, `${lang} session`);
      await page
        .getByRole("button", { name: /Press banca/ })
        .first()
        .click();
      await check("exercise");
      await axe(page, `${lang} exercise`);

      expect(problems).toEqual([]);
    });
  }
}
