import { getDictionary } from "@/i18n/lang";
import { fill } from "@/i18n/dictionary";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/shared/ui";
import { formatClock, useStopSignal, useTimer } from "@/shared/hooks/useTimer";
import { holdTimerId } from "@/domain/restTimers";
import { ExerciseCategory } from "@/domain/types";
import { HoldTimer } from "./HoldTimer";
import { holdPhase } from "./holdPhase";
import DistanceField from "./DistanceField";
import TargetChoice from "./TargetChoice";
import "./TimedSetBlock.css";

interface TimedSetBlockProps {
  setId: string;
  setNumber: number;
  setTotal: number;
  category: ExerciseCategory;
  initialTargetSec: number;
  // When on, reaching the target ends the hold; when off the hold runs on as overtime.
  chainRest: boolean;
  /** Set when the exercise tracks distance. */
  distanceUnit?: "km" | "mi";
  /** A chained rest is on screen: this hold waits under it, ready to start early. */
  resting: boolean;
  /** Hidden while a logged set is edited; the timer keeps going. */
  hidden?: boolean;
  /** Shown between the block and the controls, as on the boards. */
  heading?: ReactNode;
  // The hold is over: the seconds actually held and the distance typed, if any.
  // `rest` is off when another timer or Finish ended it, so no rest is chained.
  onHoldDone: (seconds: number, distance: string, rest: boolean) => void;
  /** Ends the rest so this hold can start now. */
  onEndRest: () => void;
}

// One hold: the block, the target, the distance and the main button.
export function TimedSetBlock(props: TimedSetBlockProps) {
  const { setId, setNumber, setTotal, category, initialTargetSec, chainRest, distanceUnit, resting } = props;
  const L = getDictionary().logTimers;
  const timer = useTimer(holdTimerId(setId), initialTargetSec);
  // Written with the set, so a distance alone never logs one; lost on reload.
  const [distance, setDistance] = useState("");

  const heldSec = Math.round(timer.elapsedMs / 1000);
  const doneRef = useRef(false);
  const finish = (rest = true) => {
    if (doneRef.current) return;
    doneRef.current = true;
    timer.reset();
    props.onHoldDone(heldSec, distance, rest);
  };

  // Ended from outside: logged like Stop and log, but under a second there is no set.
  useStopSignal(holdTimerId(setId), () => (heldSec < 1 ? timer.reset() : finish(false)));

  // Reaching the target ends the hold when a rest is chained after it.
  useEffect(() => {
    if (chainRest && timer.isComplete) finish();
    // finish reads the current render's values, which these dependencies track.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chainRest, timer.isComplete]);

  const name = category === "cardio" ? L.effort : L.hold;
  const holdTimer = (
    <HoldTimer timer={timer} name={name} setNumber={setNumber} setTotal={setTotal} onDiscard={timer.reset} />
  );
  // While a set is edited the phone hides the hold; the wide split keeps it in its timer half.
  if (props.hidden) return resting ? null : <div className="timedSetWideOnly">{holdTimer}</div>;

  const phase = holdPhase(timer);
  const targetSec = Math.round(timer.targetMs / 1000);
  // Past the target there is nothing left to choose; a running effort makes room for its distance.
  const choosing = !timer.isComplete && !(distanceUnit && phase !== "ready");
  const startNow = () => {
    if (resting) props.onEndRest();
    timer.start();
  };

  return (
    <>
      {!resting && holdTimer}
      {props.heading}
      {timer.isComplete && <p className="timedSetHelp">{L.targetReachedHelp}</p>}
      {choosing && <TargetChoice category={category} targetSec={targetSec} onChange={timer.setTargetSec} />}
      {distanceUnit && !resting && (
        <DistanceField setNumber={setNumber} unit={distanceUnit} value={distance} onChange={setDistance} />
      )}
      {phase === "ready" ? (
        <Button kind="primary" onClick={startNow}>
          {fill(resting ? L.startNameNow : L.startName, { name: name.toLowerCase() })}
        </Button>
      ) : (
        <Button kind="primary" tone="accent" onClick={() => finish()} disabled={heldSec < 1}>
          {phase === "running" ? L.stopAndLog : fill(L.stopAndLogTime, { time: formatClock(timer.elapsedMs) })}
        </Button>
      )}
    </>
  );
}

export default TimedSetBlock;
