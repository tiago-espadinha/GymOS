import type { ReactNode } from "react";
import { getDictionary } from "@/i18n/lang";
import { ListboxSheet } from "@/shared/ui";
import { TIMER_SOUNDS, playSound, silence, type TimerSound } from "@/prefs/timerSound";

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
  const d = getDictionary().settings;
  const names: Record<TimerSound, string> = {
    beep: d.soundBeep,
    triple: d.soundTriple,
    bell: d.soundBell,
    chime: d.soundChime,
  };
  const close = () => {
    silence();
    onOpenChange(false);
  };

  return (
    <>
      <button
        type="button"
        className="settingsRow settingsSound"
        aria-haspopup="dialog"
        onClick={() => onOpenChange(true)}
      >
        <span className="settingsRowLabel">{d.timerSound}</span>
        <span className="settingsRowValue">{names[sound]}</span>
      </button>
      {open && (
        <ListboxSheet
          title={d.timerSound}
          options={Object.keys(TIMER_SOUNDS).map((key) => ({ key, name: names[key as TimerSound] }))}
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
