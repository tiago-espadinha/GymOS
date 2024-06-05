import { getDictionary } from "@/i18n/lang";
import { fill } from "@/i18n/dictionary";
import { Icon } from "@/shared/ui";
import { Exercise } from "@/domain/types";
import { exerciseNameError } from "./buildPlan";
import { describeExercise } from "./describeExercise";
import { useUnitPrefs } from "@/prefs/unitPrefs";

interface ExerciseSummaryProps {
  exercise: Exercise;
  number: number;
  invalid: boolean;
  onExpand: () => void;
}

/** A collapsed exercise: number, name and how it is measured. Tapping it opens the card. */
export function ExerciseSummary({ exercise, number, invalid, onExpand }: ExerciseSummaryProps) {
  const { distance } = useUnitPrefs();
  const d = getDictionary().planForm;
  const name = exercise.name.trim();
  return (
    <button
      type="button"
      className={`exerciseSummary${invalid ? " exerciseSummary--error" : ""}`}
      aria-expanded={false}
      data-exercise-header={exercise.id}
      onClick={onExpand}
    >
      <span className="exerciseNumber" aria-hidden="true">
        {number}
      </span>
      <span className="exerciseSummaryText">
        <span className={`exerciseSummaryName${name ? "" : " exerciseSummaryName--empty"}`}>
          {name || fill(d.exerciseDefault, { n: number })}
        </span>
        {invalid ? (
          <span className="exerciseError">
            <Icon name="warning" />
            {exerciseNameError()}
          </span>
        ) : (
          <span className="exerciseSummaryMeta">{describeExercise(exercise, distance)}</span>
        )}
      </span>
      <Icon name="chevron-down" className="exerciseSummaryChevron" />
    </button>
  );
}

export default ExerciseSummary;
