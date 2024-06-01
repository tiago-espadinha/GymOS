import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { muscleLabel } from "@/domain/muscleGroups";
import type { TrainingPlan, WorkoutSession } from "@/domain/types";
import { exportToCSV, importFromCSV } from "@/data/csv";
import { computeMetric, getExerciseMeta } from "@/domain/metrics";
import { formatSet } from "@/domain/sessionList";
import { planSummary } from "@/domain/plans";
import { getLang, saveLangChoice } from "./lang";

const plans: TrainingPlan[] = [
  {
    id: "p1",
    name: "Push",
    desc: "",
    exercises: [{ id: "e1", name: "Bench", muscleGroup: "Chest", category: "strength", trackingType: "reps" }],
  },
];
const sessions: WorkoutSession[] = [
  {
    id: "s1",
    planId: "p1",
    planName: "Push",
    date: "2026-11-16",
    notes: "",
    exercises: [
      {
        id: "e1",
        name: "Bench",
        muscleGroup: "Chest",
        category: "strength",
        trackingType: "reps",
        sets: [{ id: "a", weight: "82.5", reps: "8" }],
      },
    ],
  },
];

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  });
  vi.stubGlobal("document", { documentElement: { lang: "" } });
});
afterEach(() => saveLangChoice("en"));

describe("data across languages", () => {
  it("exports the same CSV in every language, with a point and English words", () => {
    saveLangChoice("en");
    const english = exportToCSV(plans, sessions);
    for (const lang of ["es", "pt"] as const) {
      saveLangChoice(lang);
      expect(exportToCSV(plans, sessions)).toBe(english);
    }
    expect(english).toContain("Chest,strength,reps,82.5,8");
  });

  it("imports a file exported in another language to equal data", () => {
    saveLangChoice("es");
    const csv = exportToCSV(plans, sessions);
    saveLangChoice("pt");
    const imported = importFromCSV(csv);
    expect(imported.sessions[0].exercises[0].sets[0]).toMatchObject({ weight: "82.5", reps: "8" });
    expect(imported.plans[0].exercises[0]).toMatchObject({ muscleGroup: "Chest", category: "strength" });
  });
});

describe("what the user reads", () => {
  it("shows the decimal comma, translated muscle groups and plurals in Spanish and Portuguese", () => {
    saveLangChoice("es");
    expect(getLang()).toBe("es");
    expect(formatSet(sessions[0].exercises[0].sets[0], sessions[0].exercises[0])).toBe("82,5 kg × 8");
    expect(planSummary(plans[0])).toBe("1 ejercicio · Pecho");
    expect(muscleLabel("Back")).toBe("Espalda");

    saveLangChoice("pt");
    expect(formatSet(sessions[0].exercises[0].sets[0], sessions[0].exercises[0])).toBe("82,5 kg × 8");
    expect(planSummary(plans[0])).toBe("1 exercício · Peito");
    expect(muscleLabel("Back")).toBe("Costas");
  });

  it("keeps English as it was", () => {
    saveLangChoice("en");
    expect(formatSet(sessions[0].exercises[0].sets[0], sessions[0].exercises[0])).toBe("82.5 kg × 8");
    expect(planSummary(plans[0])).toBe("1 exercise · Chest");
  });

  it("writes metric labels with the language's separator", () => {
    const exercise = sessions[0].exercises[0];
    const label = (lang: "en" | "es") => {
      saveLangChoice(lang);
      return computeMetric(exercise.sets, getExerciseMeta(exercise), "average")?.label;
    };
    expect(label("en")).toBe("82.5 kg/rep");
    expect(label("es")).toBe("82,5 kg/rep.");
  });
});
