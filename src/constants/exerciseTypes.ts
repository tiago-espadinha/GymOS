import { getDictionary } from "../i18n/lang";
import { ExerciseCategory, TrackingType } from "../types";

export const EXERCISE_CATEGORIES: ExerciseCategory[] = [
  "strength",
  "calisthenics",
  "cardio",
];

export const categoryLabel = (category: ExerciseCategory): string => getDictionary().categories[category];

// Small glyphs used in badges/headers - keeps things monospace/console-like
// rather than pulling in an icon library.
export const CATEGORY_ICONS: Record<ExerciseCategory, string> = {
  strength: "\u25C6", // ◆
  calisthenics: "\u25C9", // ◉
  cardio: "\u2248", // ≈
};

export const CATEGORY_COLORS: Record<ExerciseCategory, string> = {
  strength: "var(--color-text)",
  calisthenics: "var(--color-accent)",
  cardio: "var(--color-danger)",
};

// Sensible default tracking type per category - still overridable per exercise
// (e.g. a weighted plank hold is calisthenics + time, a farmer's carry is
// strength + time, sprints are cardio + reps-of-intervals, etc).
export const DEFAULT_TRACKING_TYPE: Record<ExerciseCategory, TrackingType> = {
  strength: "reps",
  calisthenics: "reps",
  cardio: "time",
};

export const DEFAULT_TRACK_WEIGHT: Record<ExerciseCategory, boolean> = {
  strength: true,
  calisthenics: false,
  cardio: false,
};

export const DEFAULT_TRACK_DISTANCE: Record<ExerciseCategory, boolean> = {
  strength: false,
  calisthenics: false,
  cardio: true,
};

export const trackingTypeLabel = (type: TrackingType): string => getDictionary().categories[type];
