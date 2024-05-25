import { useState } from "react";
import { getDictionary } from "../../../i18n/lang";
import { Icon, SaveFailedAlert } from "../../shared";
import { ACCENTS, saveAccent, useAccent, type AccentId } from "../../../utils/accentPrefs";

/** A row of accent swatches. A choice the browser refuses to store is undone, so the screen shows what is stored. */
export function AccentPicker() {
  const d = getDictionary().settings;
  const accent = useAccent();
  const [saveFailures, setSaveFailures] = useState(0);
  const current = ACCENTS.find((a) => a.id === accent) ?? ACCENTS[0];

  const choose = (next: AccentId) => setSaveFailures((n) => (saveAccent(next) ? 0 : n + 1));

  return (
    <>
      <div className="settingsRow">
        <span className="settingsRowLabel">{d.accentColor}</span>
        <span className="accentName">{d[current.id]}</span>
      </div>
      <div role="group" aria-label={d.accentGroup} className="accentSwatches">
        {ACCENTS.map(({ id }) => (
          <button
            key={id}
            type="button"
            className={`accentSwatch accentSwatch--${id}`}
            aria-label={d[id]}
            aria-pressed={id === accent}
            onClick={() => choose(id)}
          >
            {id === accent && <Icon name="check" />}
          </button>
        ))}
      </div>
      {saveFailures > 0 && (
        <SaveFailedAlert key={saveFailures}>
          {d.accentSaveFailed}
        </SaveFailedAlert>
      )}
    </>
  );
}
