import { WorkoutSession } from "../types";
import type { WeightUnit } from "./unitPrefs";
import { kgTo, weightLabel } from "./units";
import { formatNumber, getDictionary, getLang } from "../i18n/lang";
import { plural } from "../i18n/plural";

// Set count and total volume (weight x reps) of a saved session.
export function sessionStats(session: WorkoutSession): { sets: number; volume: number } {
  let sets = 0;
  let volume = 0;
  for (const exercise of session.exercises) {
    for (const set of exercise.sets) {
      sets += 1;
      volume += (parseFloat(set.weight) || 0) * (parseInt(set.reps) || 0);
    }
  }
  return { sets, volume };
}

// The parts of a session row: "30 sets", "5,022 kg" ("" when nothing was lifted) in the chosen
// unit, and the notes folded onto one line. The volume comes in kg.
export function sessionCells(
  stats: { sets: number; volume: number },
  notes = "",
  unit: WeightUnit = "kg",
): { sets: string; volume: string; notes: string } {
  return {
    sets: `${stats.sets} ${plural(getLang(), stats.sets, getDictionary().count.set)}`,
    volume: stats.volume > 0 ? `${formatNumber(Math.round(kgTo(stats.volume, unit)))} ${weightLabel(unit)}` : "",
    notes: notes.replace(/\s+/g, " ").trim(),
  };
}

// "30 sets · 5,022 kg · Felt strong", skipping the empty parts.
export function sessionSummary(stats: { sets: number; volume: number }, notes = "", unit: WeightUnit = "kg"): string {
  const { sets, volume, notes: note } = sessionCells(stats, notes, unit);
  return [sets, volume, note].filter(Boolean).join(" · ");
}

// Sessions by date, newest first. Storage order is not date order: import appends and a
// backdated save is prepended. The sort is stable, so a same-day tie keeps save order.
export function newestFirst(sessions: WorkoutSession[]): WorkoutSession[] {
  return sessions.toSorted((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

// Imported sessions may have no plan id, so their saved plan name groups them instead.
export function sessionPlanKey(session: WorkoutSession): string {
  return session.planId || `name:${session.planName}`;
}

// The plans that have saved sessions, by their latest session, named as last saved,
// with how many sessions each has. Archived and deleted plans count: the filter lists
// history, not the current plans.
export function sessionPlans(sessions: WorkoutSession[]): { key: string; name: string; count: number }[] {
  const plans = new Map<string, { key: string; name: string; count: number }>();
  for (const session of newestFirst(sessions)) {
    const key = sessionPlanKey(session);
    const plan = plans.get(key);
    if (plan) plan.count += 1;
    else plans.set(key, { key, name: session.planName, count: 1 });
  }
  return [...plans.values()];
}
