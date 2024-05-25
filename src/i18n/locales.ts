/** Every language the app can name; AVAILABLE_LANGS is the subset that has a dictionary today. */
export type Lang = "en" | "es" | "pt";

/** Languages with a finished dictionary. Spanish and Portuguese join this list with their dictionaries. */
export const AVAILABLE_LANGS: readonly Lang[] = ["en"];

export const DEFAULT_LANG: Lang = "en";

/**
 * The BCP 47 tag each format uses per language. English is not one locale today: dates read
 * day-first ("4 May"), the short date reads US-style ("May 4, 26") and numbers group with commas.
 */
export interface FormatLocales {
  /** Day-first dates: "Sun 15 Nov", "7 May 2026", "November 2026". */
  date: string;
  /** The compact date on the exercise rows: "May 4, 26". */
  dateCompact: string;
  /** Grouped numbers: "5,022". */
  number: string;
}

export const FORMAT_LOCALES: Record<Lang, FormatLocales> = {
  en: { date: "en-GB", dateCompact: "en-US", number: "en-US" },
  es: { date: "es-ES", dateCompact: "es-ES", number: "es-ES" },
  pt: { date: "pt-PT", dateCompact: "pt-PT", number: "pt-PT" },
};

const isLang = (value: unknown): value is Lang => value === "en" || value === "es" || value === "pt";

const baseLanguage = (tag: string): string => tag.toLowerCase().split(/[-_]/)[0];

/**
 * Picks the language to show. A stored choice wins when it is a known, available language;
 * otherwise the first device language whose base (es-MX gives es) is available; otherwise English.
 * Anything unrecognised, such as a stored "fr" or a number, is ignored.
 */
export function resolveLang(
  stored: unknown,
  deviceLanguages: readonly string[],
  available: readonly Lang[] = AVAILABLE_LANGS,
): Lang {
  if (isLang(stored) && available.includes(stored)) return stored;
  for (const tag of deviceLanguages) {
    const base = baseLanguage(tag);
    if (isLang(base) && available.includes(base)) return base;
  }
  return DEFAULT_LANG;
}
