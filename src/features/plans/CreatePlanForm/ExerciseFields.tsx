import { getDictionary } from "@/i18n/lang";
import { fill } from "@/i18n/dictionary";
import { useId } from "react";
import { Icon, SegmentedControl, Select } from "@/shared/ui";
import { foldAway } from "@/shared/ui/Fold/fold";
import { MUSCLE_GROUPS, muscleLabel } from "@/domain/muscleGroups";
import { EXERCISE_CATEGORIES, categoryLabel } from "@/domain/exerciseTypes";
import { getExerciseMeta } from "@/domain/metrics";
import { Exercise, TrackingType } from "@/domain/types";
import { exerciseNameError } from "./buildPlan";
import { ExerciseTracking } from "./ExerciseTracking";
import { withCategory } from "./withCategory";

interface ExerciseFieldsProps {
  exercise: Exercise;
  number: number;
  invalid: boolean;
  onChange: (exercise: Exercise) => void;
  onRemove: () => void;
}

const trackingOptions = (): { value: TrackingType; label: string }[] => {
  const d = getDictionary().planForm;
  return [
    { value: "reps", label: d.reps },
    { value: "time", label: d.time },
  ];
};
const categoryOptions = () => EXERCISE_CATEGORIES.map((c) => ({ value: c, label: categoryLabel(c) }));

/** The expanded exercise card. Only one is open at a time; the rest are ExerciseSummary rows. */
export function ExerciseFields({ exercise, number, invalid, onChange, onRemove }: ExerciseFieldsProps) {
  const errorId = useId();
  const d = getDictionary().planForm;
  const meta = getExerciseMeta(exercise);
  const set = (changes: Partial<Exercise>) => onChange({ ...exercise, ...changes });

  return (
    <div className={`exerciseCard${invalid ? " exerciseCard--error" : ""}`}>
      <div className="exerciseCardHead">
        <span className="exerciseNumber" aria-hidden="true">
          {number}
        </span>
        <input
          className="exerciseNameInput"
          aria-label={fill(d.exerciseNameAria, { n: number })}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          data-exercise-name={exercise.id}
          value={exercise.name}
          placeholder={d.exerciseNamePlaceholder}
          onChange={(e) => set({ name: e.target.value })}
        />
      </div>
      {invalid && (
        <p id={errorId} className="exerciseError exerciseCardError">
          <Icon name="warning" />
          {exerciseNameError()}
        </p>
      )}

      <div className="exerciseGroup">
        <span className="exerciseGroupLabel" aria-hidden="true">
          {d.category}
        </span>
        <SegmentedControl
          label={d.category}
          options={categoryOptions()}
          value={meta.category}
          onChange={(c) => onChange(withCategory(exercise, c))}
        />
      </div>

      <div className="exercisePair">
        <Select
          label={d.muscleGroup}
          value={exercise.muscleGroup}
          options={MUSCLE_GROUPS}
          display={muscleLabel}
          onChange={(g) => set({ muscleGroup: g })}
        />
        <div className="exerciseGroup">
          <span className="exerciseGroupLabel" aria-hidden="true">
            {d.measuredIn}
          </span>
          <SegmentedControl
            label={d.measuredIn}
            tone="accent"
            options={trackingOptions()}
            value={meta.trackingType}
            onChange={(t) => set({ trackingType: t })}
          />
        </div>
      </div>

      <ExerciseTracking meta={meta} set={set} />

      <button
        type="button"
        className="exerciseRemove"
        aria-label={fill(d.removeAria, { n: number })}
        onClick={(e) => {
          foldAway(e.currentTarget.closest("li"));
          onRemove();
        }}
      >
        {d.removeExercise}
      </button>
    </div>
  );
}

export default ExerciseFields;
