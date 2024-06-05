import { getDictionary } from "@/i18n/lang";
import { fill } from "@/i18n/dictionary";
import { categoryLabel } from "@/domain/exerciseTypes";
import { muscleLabel } from "@/domain/muscleGroups";
import { getExerciseMeta } from "@/domain/metrics";
import { Exercise } from "@/domain/types";
import type { DistanceUnit } from "@/prefs/unitPrefs";

/** How a set is measured, using the same defaults the Log screens apply. */
function measure(exercise: Exercise, distance: DistanceUnit): string {
  const meta = getExerciseMeta(exercise);
  const d = getDictionary().planForm;
  if (meta.trackingType === "reps") return meta.trackWeight ? d.weightTimesReps : d.repsOnly;
  return meta.trackDistance ? fill(d.timePlusDistance, { unit: distance }) : d.timeOnly;
}

/** The subtitle of a collapsed exercise: "Strength · Legs · weight × reps", distance in the unit chosen in Settings. */
export function describeExercise(exercise: Exercise, distance: DistanceUnit = "km"): string {
  return [
    categoryLabel(getExerciseMeta(exercise).category),
    muscleLabel(exercise.muscleGroup),
    measure(exercise, distance),
  ].join(" · ");
}
