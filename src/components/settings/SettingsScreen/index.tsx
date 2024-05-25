import { ComponentProps } from "react";
import { getDictionary } from "../../../i18n/lang";
import { BrandMark } from "../../shared";
import { DataSection } from "./DataSection";
import { PreferenceSections } from "./PreferenceSections";
import "./SettingsScreen.css";

/** The Settings tab: appearance, units, timers, language and data, then About. */
export function SettingsScreen(props: ComponentProps<typeof DataSection>) {
  const d = getDictionary().settings;
  return (
    <div className="dataScreen">
      <header className="dataHeader">
        <h1 className="dataTitle">{d.title}</h1>
      </header>

      <PreferenceSections />

      <DataSection {...props} />

      <footer className="settingsAbout">
        <BrandMark className="settingsAbout__mark" />
        <div>
          <p className="settingsAbout__name">GymOS</p>
          <p className="settingsHint">{d.aboutHint}</p>
        </div>
        <p className="settingsHint settingsAbout__version">v{__APP_VERSION__}</p>
      </footer>
    </div>
  );
}
