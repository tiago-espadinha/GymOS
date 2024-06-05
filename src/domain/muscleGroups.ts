import { getDictionary } from "@/i18n/lang";

/** The stored (English) value of each built-in muscle group; CSV and saved plans keep these words. */
export const MUSCLE_GROUPS = [
  "Chest",
  "Back",
  "Shoulders",
  "Biceps",
  "Triceps",
  "Legs",
  "Glutes",
  "Core",
  "Cardio",
  "Other",
];

export const MUSCLE_GROUP_COLORS: Record<string, string> = Object.fromEntries(
  MUSCLE_GROUPS.map((group) => [group, "var(--color-text-muted)"]),
);

/** The muscle group as shown: built-in ones in the shown language, any other (typed or imported) as stored. */
export const muscleLabel = (stored: string): string => {
  const labels: Record<string, string> = getDictionary().muscles;
  return Object.hasOwn(labels, stored) ? labels[stored] : stored;
};

export default {
  MUSCLE_GROUPS,
  MUSCLE_GROUP_COLORS,
};
