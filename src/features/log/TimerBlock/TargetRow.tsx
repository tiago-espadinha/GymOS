import { getDictionary } from "@/i18n/lang";
import { fill } from "@/i18n/dictionary";
import { TimeField } from "@/shared/ui";
import { getAdjustStepSec } from "@/domain/timerPresets";
import { TimerButton } from ".";

interface TargetRowProps {
  targetMs: number;
  /** False once a rest is over: a shorter target means nothing, so −step goes and its place stays empty. */
  canShorten?: boolean;
  /** The shortest target −step may leave; by default it can reach zero. */
  keepAStep?: boolean;
  onAdjust: (deltaSeconds: number) => void;
  onType: (seconds: number) => void;
}

// − target + inside a running timer: the steps nudge the target, tapping it types one.
export function TargetRow({ targetMs, canShorten = true, keepAStep = false, onAdjust, onType }: TargetRowProps) {
  const L = getDictionary().logTimers;
  const seconds = Math.round(targetMs / 1000);
  const step = getAdjustStepSec(seconds);
  return (
    <>
      {canShorten ? (
        <TimerButton onClick={() => onAdjust(-step)} disabled={keepAStep && seconds <= step}>
          {fill(L.lessSeconds, { n: step })}
        </TimerButton>
      ) : (
        <span />
      )}
      <label className="timerTarget">
        <TimeField label={L.timerTarget} seconds={seconds} onCommit={onType} />
        <span className="timerTargetCaption" aria-hidden="true">
          {L.target}
        </span>
      </label>
      <TimerButton onClick={() => onAdjust(step)}>{fill(L.moreSeconds, { n: step })}</TimerButton>
    </>
  );
}

export default TargetRow;
