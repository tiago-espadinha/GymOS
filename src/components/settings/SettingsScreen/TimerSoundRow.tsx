import type { ReactNode } from "react";
import { ListboxSheet } from "../../shared";
import { TIMER_SOUNDS, playSound, silence, type TimerSound } from "../../../utils/timerSound";

interface TimerSoundRowProps {
  sound: TimerSound;
  /** A preview repeats as a timer would. */
  repeat: boolean;
  onPick: (sound: TimerSound) => void;
  /** Whether the sheet is open, and so where a refused save is said. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  alert: ReactNode;
}

/** The chosen sound, picked in a sheet that plays each one and stays open to compare. */
export function TimerSoundRow({ sound, repeat, onPick, open, onOpenChange, alert }: TimerSoundRowProps) {
  const close = () => {
    silence();
    onOpenChange(false);
  };

  return (
    <>
      <button type="button" className="settingsRow settingsSound" aria-haspopup="dialog" onClick={() => onOpenChange(true)}>
        <span className="settingsRowLabel">Timer sound</span>
        <span className="settingsRowValue">{TIMER_SOUNDS[sound].name}</span>
      </button>
      {open && (
        <ListboxSheet
          title="Timer sound"
          options={Object.entries(TIMER_SOUNDS).map(([key, { name }]) => ({ key, name }))}
          selectedKey={sound}
          onPick={(key) => {
            onPick(key as TimerSound);
            playSound("preview", key as TimerSound, repeat);
          }}
          onClose={close}
        >
          {alert && <div className="settingsSheetAlert">{alert}</div>}
        </ListboxSheet>
      )}
    </>
  );
}
