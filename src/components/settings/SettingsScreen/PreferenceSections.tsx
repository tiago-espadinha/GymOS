import { useState } from "react";
import { getDictionary } from "../../../i18n/lang";
import { SaveFailedAlert, SegmentedControl } from "../../shared";
import { AccentPicker } from "./AccentPicker";
import { Section, SettingRow } from "./Section";
import { TimerSection } from "./TimerSection";
import {
  saveUnitPrefs,
  useUnitPrefs,
  type UnitPreferences,
} from "../../../utils/unitPrefs";

/** Appearance, Units, Timers and Language. A unit choice the browser refuses to store is undone, so the screen shows what is stored. */
export function PreferenceSections() {
  const d = getDictionary().settings;
  const units = useUnitPrefs();
  const [saveFailures, setSaveFailures] = useState(0);

  const choose = (next: UnitPreferences) => {
    if (saveUnitPrefs(next)) {
      setSaveFailures(0);
    } else {
      setSaveFailures((n) => n + 1);
    }
  };

  return (
    <>
      <Section title={d.appearance}>
        <AccentPicker />
      </Section>

      <Section title={d.units}>
        <div>
          <SettingRow label={d.weight}>
            <SegmentedControl
              label={d.weightUnit}
              tone="accent"
              options={[
                { value: "kg", label: "kg" },
                { value: "lbs", label: "lb" },
              ]}
              value={units.weight}
              onChange={(weight) => choose({ ...units, weight })}
            />
          </SettingRow>
          <SettingRow label={d.distance}>
            <SegmentedControl
              label={d.distanceUnit}
              tone="accent"
              options={[
                { value: "km", label: "km" },
                { value: "mi", label: "mi" },
              ]}
              value={units.distance}
              onChange={(distance) => choose({ ...units, distance })}
            />
          </SettingRow>
        </div>
        {saveFailures > 0 && (
          <SaveFailedAlert key={saveFailures}>
            {d.unitSaveFailed}
          </SaveFailedAlert>
        )}
      </Section>

      <TimerSection />

      <Section title={d.language}>
        <SettingRow label={d.appLanguage}>
          <span className="settingsRowValue">{d.languageName}</span>
        </SettingRow>
      </Section>
    </>
  );
}
