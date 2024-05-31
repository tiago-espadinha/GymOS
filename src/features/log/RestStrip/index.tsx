import { getDictionary } from "@/i18n/lang";
import { useEffect, useState } from "react";
import { formatRestClock } from "@/shared/hooks/useTimer";
import { ExerciseLog } from "@/domain/types";
import { findRunningRest } from "@/domain/restTimers";
import "./RestStrip.css";

interface RestStripProps {
  exercises: ExerciseLog[];
  /** The exercise on screen, whose own rest block already shows its rest. */
  openExerciseId: string | null;
  onOpen: (exerciseId: string) => void;
}

// Read-only: the rest itself is run by the exercise's own timer, this only
// mirrors it so it stays visible from the list.
export function RestStrip({ exercises, openExerciseId, onOpen }: RestStripProps) {
  const L = getDictionary().logTimers;
  const [rest, setRest] = useState(() => findRunningRest(exercises, Date.now()));

  useEffect(() => {
    const id = setInterval(() => setRest(findRunningRest(exercises, Date.now())), 500);
    return () => clearInterval(id);
  }, [exercises]);

  if (!rest || rest.exerciseId === openExerciseId) return null;
  return (
    <button type="button" className="restStrip" onClick={() => onOpen(rest.exerciseId)}>
      <span className="restStripLabel">{rest.remainingMs === 0 ? L.restOver : L.rest}</span>
      <span className="restStripTime">{formatRestClock(rest.remainingMs, rest.overtimeMs)}</span>
      <span className="restStripName">{rest.exerciseName}</span>
    </button>
  );
}

export default RestStrip;
