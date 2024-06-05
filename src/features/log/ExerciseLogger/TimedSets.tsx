import type { ReactNode } from "react";
import { WORK_PRESETS } from "@/domain/timerPresets";
import { ExerciseLog, Set } from "@/domain/types";
import { getExerciseMeta } from "@/domain/metrics";
import { generateId } from "@/shared/lib/id";
import { NO_VALUES, currentSetNumber } from "@/domain/sessionList";
import { currentSetIndex, virtualSetId } from "@/domain/setModel";
import TimedSetBlock from "@/features/log/TimedSetBlock";
import SetsTable from "@/features/log/SetsTable";
import { useTimerPrefs } from "@/prefs/timerPrefs";
import { useUnitPrefs } from "@/prefs/unitPrefs";
import { storedDistance } from "@/domain/units";

interface TimedSetsProps {
  exercise: ExerciseLog;
  onChange: (exercise: ExerciseLog) => void;
  resting: boolean;
  /** Kicker and title, placed under the hold block. */
  heading: ReactNode;
  /** The logged set being edited; the hold block steps aside meanwhile. */
  editing: { index: number; label: string } | null;
  format: (set: Set) => string;
  lastTime: ((index: number) => string) | null;
  onRest: (setId: string) => void;
  onEndRest: () => void;
  onEdit: (index: number) => void;
  onRemove: (index: number) => void;
}

// The hold block for the current set, then the sets table (hidden during a rest, as for reps).
export function TimedSets(props: TimedSetsProps) {
  const { exercise, onChange, resting, editing } = props;
  const { category, trackDistance, distanceUnit } = getExerciseMeta(exercise);
  const units = useUnitPrefs();
  // Holds and loaded carries chain into a rest unless Settings says not to; cardio never does.
  const chainRest = useTimerPrefs().restAfterHolds && category !== "cardio";

  const index = currentSetIndex(exercise);
  const { number, total } = currentSetNumber(exercise);
  const hold: Set = exercise.sets[index] ?? { id: virtualSetId(exercise), weight: "", reps: "" };

  // The hold's timer is already reset, so a virtual id can give way to the set's own.
  const holdDone = (seconds: number, distance: string, rest: boolean) => {
    const id = hold.id === virtualSetId(exercise) ? generateId() : hold.id;
    const logged: Set = { ...hold, id, duration: String(seconds), completed: true };
    if (parseFloat(distance) > 0) logged.distance = storedDistance(distance, units.distance, distanceUnit);
    onChange({
      ...exercise,
      sets:
        index < exercise.sets.length
          ? exercise.sets.map((s, i) => (i === index ? logged : s))
          : [...exercise.sets, logged],
    });
    if (chainRest && rest) props.onRest(id);
  };

  const lastHeldSec = Number(exercise.sets.findLast((s) => Number(s.duration) > 0)?.duration) || 0;

  return (
    <>
      <TimedSetBlock
        // The virtual next set keeps its id, so the index makes each new hold a fresh one.
        key={`${hold.id}:${index}`}
        setId={hold.id}
        setNumber={number}
        setTotal={total}
        category={category}
        initialTargetSec={lastHeldSec || WORK_PRESETS[category][0]}
        chainRest={chainRest}
        distanceUnit={trackDistance ? units.distance : undefined}
        resting={resting}
        hidden={Boolean(editing)}
        heading={props.heading}
        onHoldDone={holdDone}
        onEndRest={props.onEndRest}
      />
      {/* Kept while editing: a hold that ends meanwhile starts a rest under the edit panel. */}
      {(!resting || editing) && exercise.sets.length > 0 && (
        <SetsTable
          sets={exercise.sets}
          // The hold block is the current set, so the table has no NOW row.
          currentIndex={-1}
          draftLabel={NO_VALUES}
          editing={editing}
          format={props.format}
          lastTime={props.lastTime}
          onEdit={props.onEdit}
          onRemove={props.onRemove}
        />
      )}
    </>
  );
}

export default TimedSets;
