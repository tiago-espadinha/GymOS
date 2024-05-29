import { useState } from "react";
import { getDictionary, loadLangChoice, saveLangChoice, type LangChoice } from "../../../i18n/lang";
import { ListboxSheet, SaveFailedAlert } from "../../shared";

/** Each language in its own words, whatever language is shown, so it can be found from any other. */
const LANGUAGE_NAMES = { en: "English", es: "Español", pt: "Português" } as const;

/** The language in use, picked in a sheet: Device (follow the phone or browser) or one language. */
export function LanguageRow() {
  const d = getDictionary().settings;
  const choice = loadLangChoice();
  const [open, setOpen] = useState(false);
  const [saveFailures, setSaveFailures] = useState(0);

  const names: Record<LangChoice, string> = { device: d.languageDevice, ...LANGUAGE_NAMES };
  const pick = (key: string) => {
    if (saveLangChoice(key as LangChoice)) {
      setSaveFailures(0);
      setOpen(false);
    } else {
      setSaveFailures((n) => n + 1);
    }
  };

  return (
    <>
      <button type="button" className="settingsRow settingsChoice" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span className="settingsRowLabel">{d.appLanguage}</span>
        <span className="settingsRowValue">{names[choice]}</span>
      </button>
      {open && (
        <ListboxSheet
          title={d.appLanguage}
          options={(Object.keys(names) as LangChoice[]).map((key) => ({ key, name: names[key] }))}
          selectedKey={choice}
          onPick={pick}
          onClose={() => setOpen(false)}
        >
          {saveFailures > 0 && (
            <div className="settingsSheetAlert">
              <SaveFailedAlert key={saveFailures}>{d.languageSaveFailed}</SaveFailedAlert>
            </div>
          )}
        </ListboxSheet>
      )}
    </>
  );
}
