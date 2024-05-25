import { getDictionary } from "../../../i18n/lang";
import { fill } from "../../../i18n/dictionary";
import { formatClock, formatRestClock, type TimerControls } from "../../../hooks/useTimer";
import { SecondaryButton } from "../../shared";
import { TimerBlock } from "../TimerBlock";
import { TargetRow } from "../TimerBlock/TargetRow";
import { HoldPhase, holdPhase } from "./holdPhase";


interface HoldTimerProps {
  timer: TimerControls;
  /** "Hold", or "Effort" for cardio. */
  name: string;
  setNumber: number;
  setTotal: number;
  /** Stop on a paused hold: drop it and go back to ready. */
  onDiscard: () => void;
}

// The white block of a hold. Ready has no buttons of its own: the hold starts from the main button.
export function HoldTimer({ timer, name, setNumber, setTotal, onDiscard }: HoldTimerProps) {
  const { isComplete, elapsedMs, targetMs, overtimeMs, progress, formattedTarget, start, pause, adjustTargetSec, setTargetSec } = timer;
  const L = getDictionary().logTimers;
  const suffix: Record<HoldPhase, string> = { ready: L.phaseReady, running: "", paused: L.phasePaused, over: L.phaseOver };
  const phase = holdPhase(timer);

  return (
    <TimerBlock
      tone="hold"
      label={name + suffix[phase]}
      setNumber={setNumber}
      meta={fill(L.setOfTotal, { n: setNumber, total: setTotal })}
      // A hold shows the time held, the number Stop and log saves; ready shows the target.
      countdown={phase === "ready" ? formattedTarget : isComplete ? formatRestClock(0, overtimeMs) : formatClock(elapsedMs)}
      // While it runs, the target row says what the target is.
      caption={phase === "ready" || phase === "running" ? "" : isComplete ? fill(L.reached, { target: formattedTarget }) : fill(L.ofTarget, { target: formattedTarget })}
      fillPct={isComplete ? 100 : Math.round(progress * 1000) / 10}
      filling={phase === "running"}
      status={phase === "ready" ? "" : phase === "over" ? L.targetReached : fill(phase === "paused" ? L.statusPaused : L.statusRunning, { name })}
      actions={
        phase === "paused" ? (
          <>
            <SecondaryButton onClick={onDiscard}>{L.stop}</SecondaryButton>
            <SecondaryButton onClick={start}>{L.resume}</SecondaryButton>
          </>
        ) : (
          phase !== "ready" && <SecondaryButton onClick={pause}>{L.pause}</SecondaryButton>
        )
      }
    >
      {phase === "running" && (
        <TargetRow targetMs={targetMs} keepAStep onAdjust={adjustTargetSec} onType={setTargetSec} />
      )}
    </TimerBlock>
  );
}
