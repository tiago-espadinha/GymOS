import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

const plans = [
  {
    id: "p1",
    name: "Pull day",
    desc: "",
    exercises: [{ id: "e1", name: "Row", muscleGroup: "Back", category: "strength", trackingType: "reps" }],
  },
];
const sessions = [
  {
    id: "s1",
    planId: "p1",
    planName: "Pull day",
    date: "2026-01-01",
    notes: "",
    exercises: [
      {
        id: "e1",
        name: "Row",
        muscleGroup: "Back",
        category: "strength",
        trackingType: "reps",
        sets: [{ id: "x", weight: "82.5", reps: "10" }],
      },
    ],
  },
];

const seed = async (page: Page, stored: Record<string, unknown> = {}) => {
  // Seed once, so a reload keeps what the test changed.
  await page.addInitScript(
    ([p, s, extra]) => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("gym:plans", JSON.stringify(p));
      localStorage.setItem("gym:sessions", JSON.stringify(s));
      for (const [key, value] of Object.entries(extra)) localStorage.setItem(key, JSON.stringify(value));
    },
    [plans, sessions, stored] as const,
  );
  await page.goto("/");
};

const tabs = (page: Page) => page.locator("nav.tab-bar button");
const lang = (page: Page) => page.evaluate(() => document.documentElement.lang);
const openSettings = (page: Page) => tabs(page).nth(3).click();
const languageRow = (page: Page) => page.locator(".settingsChoice");
const choose = async (page: Page, name: string) => {
  await languageRow(page).click();
  await page.getByRole("option", { name, exact: true }).click();
};

test.describe("a Spanish device", () => {
  test.use({ locale: "es-MX" });
  test("gets Spanish and a lang attribute to match", async ({ page }) => {
    await seed(page);
    await expect(tabs(page)).toHaveText(["Planes", "Registro", "Estadísticas", "Ajustes"]);
    expect(await lang(page)).toBe("es");
  });
});

test.describe("a Portuguese device", () => {
  test.use({ locale: "pt-BR" });
  test("gets European Portuguese and a lang attribute to match", async ({ page }) => {
    await seed(page);
    await expect(tabs(page)).toHaveText(["Planos", "Registo", "Estatísticas", "Definições"]);
    expect(await lang(page)).toBe("pt");
  });
});

test.describe("a device in another language", () => {
  test.use({ locale: "fr-FR" });
  test("gets English", async ({ page }) => {
    await seed(page);
    await expect(tabs(page)).toHaveText(["Plans", "Log", "Stats", "Settings"]);
    expect(await lang(page)).toBe("en");
  });
});

test("an unknown stored language falls back to the device without an error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await seed(page, { "gym:lang": "fr" });
  await expect(tabs(page)).toHaveText(["Plans", "Log", "Stats", "Settings"]);
  await openSettings(page);
  await expect(languageRow(page)).toContainText("Device");
  expect(errors).toEqual([]);
});

test("Settings offers Device, English, Español and Português, and the choice shows at once and survives a reload", async ({
  page,
}) => {
  await seed(page);
  await openSettings(page);
  await expect(languageRow(page)).toContainText("Device");

  await languageRow(page).click();
  await expect(page.getByRole("option")).toHaveText(["Device", "English", "Español", "Português"]);
  await page.getByRole("option", { name: "Español", exact: true }).click();

  await expect(tabs(page)).toHaveText(["Planes", "Registro", "Estadísticas", "Ajustes"]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ajustes");
  await expect(languageRow(page)).toContainText("Español");
  expect(await lang(page)).toBe("es");

  await page.reload();
  await expect(tabs(page)).toHaveText(["Planes", "Registro", "Estadísticas", "Ajustes"]);
  expect(await lang(page)).toBe("es");

  await choose(page, "Português");
  await expect(tabs(page)).toHaveText(["Planos", "Registo", "Estatísticas", "Definições"]);
  expect(await lang(page)).toBe("pt");

  await choose(page, "Dispositivo");
  await expect(tabs(page)).toHaveText(["Plans", "Log", "Stats", "Settings"]);
  expect(await lang(page)).toBe("en");
});

test("the plan form validates in the chosen language and the muscle group is translated for display only", async ({
  page,
}) => {
  await seed(page, { "gym:lang": "es" });
  await tabs(page).nth(0).click();
  await page.getByRole("button", { name: "Crear nuevo" }).click();
  await page.getByRole("button", { name: "Guardar plan" }).click();
  await expect(page.getByText("Ponle un nombre al plan").first()).toBeVisible();

  await page.getByLabel("Nombre del ejercicio 1").fill("Remo");
  await page.getByRole("button", { name: /Grupo muscular/ }).click();
  await page.getByRole("option", { name: "Espalda", exact: true }).click();
  await page.getByLabel("Nombre", { exact: true }).fill("Tirón");
  await page.getByRole("button", { name: "Guardar plan" }).click();

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("gym:plans")!));
  expect(saved.at(-1).exercises[0].muscleGroup).toBe("Back");
});

test("typed numbers take a comma or a point and show with the comma in Spanish", async ({ page }) => {
  await seed(page, { "gym:lang": "es" });
  await tabs(page).nth(1).click();
  await page.getByRole("button", { name: "Empezar", exact: true }).click();
  await page.getByRole("button", { name: /^Row/ }).click();
  const weight = page.getByRole("textbox", { name: "Peso" });
  await weight.fill("82,5");
  await expect(weight).toHaveValue("82,5");
  await weight.fill("82.5");
  await expect(weight).toHaveValue("82,5");
  await page.getByRole("textbox", { name: "Repeticiones", exact: true }).fill("8");
  await page.getByRole("button", { name: "Serie hecha" }).click();
  const stored = await page.evaluate(() => localStorage.getItem("gym:activeSession") ?? "");
  expect(stored).toContain('"weight":"82.5"');
  expect(stored).not.toContain("82,5");
});

test("an export made in Spanish imports to the same data in Portuguese and in English", async ({ page }) => {
  await seed(page, { "gym:lang": "es" });
  await openSettings(page);

  const exportCsv = async (name: string) => {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name, exact: true }).click(),
    ]);
    return readFile((await download.path())!, "utf8");
  };
  const es = await exportCsv("Exportar");
  expect(es).toContain(",82.5,10,");
  expect(es).not.toContain("82,5");

  await choose(page, "Português");
  const pt = await exportCsv("Exportar");
  expect(pt).toBe(es);

  await choose(page, "English");
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "es.csv", mimeType: "text/csv", buffer: Buffer.from(es) });
  await page.getByRole("button", { name: /Replace my data/ }).click();
  await expect(page.getByRole("heading", { name: "Backup restored" })).toBeVisible();
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem("gym:sessions")!));
  expect(after).toHaveLength(1);
  expect(after[0].exercises[0].sets[0]).toMatchObject({ weight: "82.5", reps: "10" });
  expect(after[0].exercises[0].muscleGroup).toBe("Back");
  await page.getByRole("button", { name: "Done" }).click();
  expect(await exportCsv("Export")).toBe(es);
});
