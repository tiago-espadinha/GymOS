import { getDictionary } from "@/i18n/lang";
import { useEffect } from "react";
import { formatRestClock, useStopSignal, useTimer } from "@/shared/hooks/useTimer";
import { useTimerPrefs } from "@/prefs/timerPrefs";
import { restTimerId } from "@/domain/restTimers";
import { ExerciseCategory } from "@/domain/types";
import { Button } from "@/shared/ui";
import { TimerBlock } from "@/features/log/TimerBlock";
import { TargetRow } from "@/features/log/TimerBlock/TargetRow";

interface RestBlockProps {
  setId: string;
  setNumber: number;
  /** Top right of the block; "Set n" by default. */
  meta?: string;
  category: ExerciseCategory;
  // True right after "Set done": start the rest. A rest restored from storage is left as it was.
  autoStart: boolean;
  // Called with the seconds the rest lasted, overtime included.
  onEnd: (restSeconds: number) => void;
}

export function RestBlock({ setId, setNumber, meta, category, autoStart, onEnd }: RestBlockProps) {
  // A rest already stored keeps its own target; the length from Settings is for new ones.
  const L = getDictionary().logTimers;
  const { restSec } = useTimerPrefs();
  const {
    isRunning,
    isComplete,
    elapsedMs,
    targetMs,
    overtimeMs,
    progress,
    start,
    reset,
    adjustTargetSec,
    setTargetSec,
  } = useTimer(restTimerId(setId), restSec[category]);
  // A target of 0 means the rest is already over (useTimer treats it as "no target").
  const over = isComplete || targetMs === 0;

  useEffect(() => {
    if (autoStart && !isRunning && elapsedMs === 0) start();
    // Only on mount: a later pause or End rest must not restart the rest.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const end = () => {
    const restSeconds = Math.round(elapsedMs / 1000);
    reset();
    onEnd(restSeconds);
  };
  useStopSignal(restTimerId(setId), end);

  return (
    <TimerBlock
      tone="rest"
      label={over ? L.restOver : L.rest}
      setNumber={setNumber}
      meta={meta}
      countdown={formatRestClock(Math.max(0, targetMs - elapsedMs), overtimeMs)}
      caption=""
      fillPct={over ? 100 : Math.round(progress * 1000) / 10}
      filling={isRunning && !over}
      status={over ? L.restOver : L.restStarted}
      // One label before and after the target, so the way out never moves or changes.
      // data-end-rest: Set done hands its focus to this button.
      actions={
        <Button kind="secondary" onClick={end} data-end-rest>
          {L.endRest}
        </Button>
      }
    >
      <TargetRow targetMs={targetMs} canShorten={!over} onAdjust={adjustTargetSec} onType={setTargetSec} />
    </TimerBlock>
  );
}

export default RestBlock;
