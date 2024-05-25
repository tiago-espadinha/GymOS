import { useState } from "react";
import { fill } from "../../../i18n/dictionary";
import { getDictionary } from "../../../i18n/lang";
import { SaveFailedAlert, Switch, TimeField } from "../../shared";
import { Section, SettingRow } from "./Section";
import { TimerSoundRow } from "./TimerSoundRow";
import { saveTimerPrefs, useTimerPrefs, type TimerPreferences } from "../../../utils/timerPrefs";
import { ExerciseCategory } from "../../../types";

const CATEGORIES: ExerciseCategory[] = ["strength", "calisthenics", "cardio"];

/** Rest lengths and what a timer does. A choice the browser refuses to store is undone, as for units. */
export function TimerSection() {
  const d = getDictionary();
  const s = d.settings;
  const timers = useTimerPrefs();
  const [saveFailures, setSaveFailures] = useState(0);
  const [picking, setPicking] = useState(false);
  const choose = (next: Partial<TimerPreferences>) => {
    if (saveTimerPrefs({ ...timers, ...next })) setSaveFailures(0);
    else setSaveFailures((n) => n + 1);
  };
  const alert = saveFailures > 0 && (
    <SaveFailedAlert key={saveFailures}>
      {s.timerSaveFailed}
    </SaveFailedAlert>
  );
  // iPhone browsers have no vibration, so the switch would do nothing there.
  const canVibrate = "vibrate" in navigator;

  return (
    <Section title={s.timers}>
      <div>
        <p className="settingsHint">{s.restAfterSet}</p>
        {CATEGORIES.map((key) => {
          const name = d.categories[key];
          return (
            <SettingRow key={key} label={name}>
              <TimeField
                className="settingsTime"
                label={fill(s.restFor, { name })}
                seconds={timers.restSec[key]}
                onCommit={(seconds) => choose({ restSec: { ...timers.restSec, [key]: seconds } })}
              />
            </SettingRow>
          );
        })}
      </div>
      <Switch
        label={s.restAfterHolds}
        description={s.restAfterHoldsHint}
        checked={timers.restAfterHolds}
        onChange={(restAfterHolds) => choose({ restAfterHolds })}
      />
      <Switch
        label={s.sound}
        description={s.soundHint}
        checked={timers.soundEnabled}
        onChange={(soundEnabled) => choose({ soundEnabled })}
      />
      {timers.soundEnabled && (
        <>
          <Switch
            label={s.repeatSound}
            description={s.repeatSoundHint}
            checked={timers.repeatSound}
            onChange={(repeatSound) => choose({ repeatSound })}
          />
          <TimerSoundRow
            sound={timers.sound}
            repeat={timers.repeatSound}
            onPick={(sound) => choose({ sound })}
            open={picking}
            onOpenChange={setPicking}
            alert={alert}
          />
        </>
      )}
      {canVibrate && (
        <Switch
          label={s.vibration}
          description={s.vibrationHint}
          checked={timers.vibrationEnabled}
          onChange={(vibrationEnabled) => choose({ vibrationEnabled })}
        />
      )}
      {!picking && alert}
    </Section>
  );
}
