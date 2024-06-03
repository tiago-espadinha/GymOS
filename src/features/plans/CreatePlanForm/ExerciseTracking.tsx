import { getDictionary } from "@/i18n/lang";
import { fill } from "@/i18n/dictionary";
import { SegmentedControl, Switch } from "@/shared/ui";
import { ExerciseMeta } from "@/domain/metrics";
import { Exercise } from "@/domain/types";
import { useUnitPrefs } from "@/prefs/unitPrefs";
import { weightLabel } from "@/domain/units";

interface ExerciseTrackingProps {
  meta: ExerciseMeta;
  set: (changes: Partial<Exercise>) => void;
}

const goalOptions = (): { value: "longer" | "shorter"; label: string }[] => {
  const d = getDictionary().planForm;
  return [
    { value: "longer", label: d.longer },
    { value: "shorter", label: d.shorter },
  ];
};

/** What else a set records: weight for reps, distance for cardio (in the units chosen in Settings), or which time is better. */
export function ExerciseTracking({ meta, set }: ExerciseTrackingProps) {
  const { category, trackWeight, trackDistance } = meta;
  const units = useUnitPrefs();
  const d = getDictionary().planForm;

  if (meta.trackingType === "reps") {
    return (
      <Switch
        label={d.trackWeight}
        description={fill(d.trackWeightHint, { unit: weightLabel(units.weight) })}
        checked={trackWeight}
        onChange={(on) => set({ trackWeight: on })}
      />
    );
  }

  return (
    <>
      {category === "cardio" && (
        <Switch
          label={d.trackDistance}
          description={fill(d.trackDistanceHint, { unit: units.distance })}
          checked={trackDistance}
          onChange={(on) => set({ trackDistance: on })}
        />
      )}
      {!trackDistance && (
        <div className="exerciseRow">
          <span className="exerciseGroupLabel" aria-hidden="true">
            {d.betterWhen}
          </span>
          <SegmentedControl
            label={d.betterWhen}
            options={goalOptions()}
            value={meta.timeGoal}
            onChange={(g) => set({ timeGoal: g })}
          />
        </div>
      )}
    </>
  );
}

export default ExerciseTracking;
