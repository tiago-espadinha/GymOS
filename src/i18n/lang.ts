import { en, type Dictionary } from "./dictionary";
import { FORMAT_LOCALES, resolveLang, type FormatLocales, type Lang } from "./locales";

const STORAGE_KEY = "gym:lang";

/** One dictionary per available language. */
const dictionaries: Partial<Record<Lang, Dictionary>> = { en };

/** The stored choice if it is usable, else the device's language, else English. Never throws. */
export function loadLang(): Lang {
  const device = typeof navigator === "undefined" ? [] : (navigator.languages ?? [navigator.language]);
  let stored: unknown = null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    stored = raw ? JSON.parse(raw) : null;
  } catch {
    // Unreadable storage: the device language decides.
  }
  return resolveLang(stored, device.filter(Boolean));
}

/** Points the document's lang attribute at the language, for screen readers and hyphenation. */
export function applyLang(lang: Lang): void {
  document.documentElement.lang = lang;
}

// Resolved once: the language cannot change while the app runs until Settings offers a choice.
let current: Lang | null = null;

export const getLang = (): Lang => (current ??= loadLang());

export const getDictionary = (lang: Lang = getLang()): Dictionary => dictionaries[lang] ?? en;

export const formatLocales = (lang: Lang = getLang()): FormatLocales => FORMAT_LOCALES[lang];

/** A whole number grouped for the language: 5022 gives "5,022" in English. */
export const formatNumber = (n: number, lang: Lang = getLang()): string => n.toLocaleString(formatLocales(lang).number);
