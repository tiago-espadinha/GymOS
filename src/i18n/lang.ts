import { useSyncExternalStore } from "react";
import { saveToStorage } from "../utils/storage";
import { en, fill, type Dictionary, type PluralForms } from "./dictionary";
import { es } from "./es";
import { pt } from "./pt";
import { plural } from "./plural";
import { AVAILABLE_LANGS, FORMAT_LOCALES, isLang, resolveLang, type FormatLocales, type Lang } from "./locales";

const STORAGE_KEY = "gym:lang";

/** One dictionary per available language. */
const dictionaries: Record<Lang, Dictionary> = { en, es, pt };

/** What Settings offers: follow the device, or one language. */
export type LangChoice = "device" | Lang;

const readStored = (): unknown => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null; // Unreadable storage: the device language decides.
  }
};

const deviceLanguages = (): string[] =>
  (typeof navigator === "undefined" ? [] : (navigator.languages ?? [navigator.language])).filter(Boolean);

/** The stored choice if it is a usable language, else Device. Never throws. */
export function loadLangChoice(): LangChoice {
  const stored = readStored();
  return isLang(stored) && AVAILABLE_LANGS.includes(stored) ? stored : "device";
}

/** The stored choice if it is usable, else the device's language, else English. Never throws. */
export function loadLang(): Lang {
  return resolveLang(readStored(), deviceLanguages());
}

/** Points the document's lang attribute at the language, for screen readers and hyphenation. */
export function applyLang(lang: Lang): void {
  document.documentElement.lang = lang;
}

// Resolved once and then changed only by saveLangChoice; screens follow it through useLang.
let current: Lang | null = null;
const listeners = new Set<() => void>();

/** Stores the choice and switches every screen at once. Reports whether the browser kept it. */
export function saveLangChoice(choice: LangChoice): boolean {
  if (!saveToStorage(STORAGE_KEY, choice)) return false;
  current = loadLang();
  applyLang(current);
  listeners.forEach((notify) => notify());
  return true;
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => void listeners.delete(notify);
};

/** The shown language; a component calling it re-renders when Settings changes it. */
export const useLang = (): Lang => useSyncExternalStore(subscribe, getLang);

export const getLang = (): Lang => (current ??= loadLang());

export const getDictionary = (lang: Lang = getLang()): Dictionary => dictionaries[lang];

export const formatLocales = (lang: Lang = getLang()): FormatLocales => FORMAT_LOCALES[lang];

/** A whole number grouped for the language: 5022 gives "5,022" in English. */
export const formatNumber = (n: number, lang: Lang = getLang()): string => n.toLocaleString(formatLocales(lang).number);

const DECIMAL_SEPARATOR: Record<Lang, string> = { en: ".", es: ",", pt: "," };

/** A number already written with a point ("82.5") as the shown language writes it ("82,5"). Display only. */
export const localDecimal = (text: string, lang: Lang = getLang()): string =>
  text.replace(".", DECIMAL_SEPARATOR[lang]);

/** The plural form for n in the shown language, with `{n}` in it filled: "3 things to fix". */
export const countText = (n: number, forms: PluralForms, lang: Lang = getLang()): string =>
  fill(plural(lang, n, forms), { n });

/** A count and its noun: "3 exercises", "1 exercise". */
export const countNoun = (n: number, forms: PluralForms, lang: Lang = getLang()): string =>
  `${n} ${plural(lang, n, forms)}`;
