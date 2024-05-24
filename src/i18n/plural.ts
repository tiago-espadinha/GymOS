import type { PluralForms } from "./dictionary";
import { FORMAT_LOCALES, type Lang } from "./locales";

/** The form of a word for n in the language's own plural rules: plural(es, 1, { one: "serie", other: "series" }). */
export function plural(lang: Lang, n: number, forms: PluralForms): string {
  return new Intl.PluralRules(FORMAT_LOCALES[lang].number).select(n) === "one" ? forms.one : forms.other;
}
