import { describe, expect, it } from "vitest";
import { en, fill, type Dictionary } from "./dictionary";
import { countNoun, countText, getDictionary } from "./lang";
import { AVAILABLE_LANGS } from "./locales";

describe("Dictionary", () => {
  it("rejects a dictionary with a missing key at type-check time", () => {
    // @ts-expect-error `count.set` is missing, so `npx tsc -b` fails without this directive
    const incomplete: Dictionary = { count: {} };
    expect(incomplete).toBeDefined();
    const complete: Dictionary = en;
    expect(complete.count.set.one).toBe("set");
  });
});

describe("fill", () => {
  it("replaces placeholders and leaves unknown ones as written", () => {
    expect(fill("{a} of {b} {c}", { a: 1, b: "two" })).toBe("1 of two {c}");
  });
  it("fills the count into a plural form", () => {
    expect(countText(1, en.count.thingToFix, "en")).toBe("1 thing to fix before saving");
    expect(countText(3, en.count.thingToFix, "en")).toBe("3 things to fix before saving");
    expect(countNoun(2, en.count.exercise, "en")).toBe("2 exercises");
  });
});

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

/** Every [path, text] leaf of a dictionary, plural forms included. */
const leaves = (value: unknown, path = ""): [string, string][] =>
  typeof value === "string"
    ? [[path, value]]
    : Object.entries(value as object).flatMap(([key, child]) => leaves(child, path ? `${path}.${key}` : key));

describe("translations", () => {
  const english = leaves(en);
  for (const lang of AVAILABLE_LANGS) {
    it(`${lang} has the same keys and placeholders as English`, () => {
      const own = leaves(getDictionary(lang));
      expect(own.map(([path]) => path)).toEqual(english.map(([path]) => path));
      own.forEach(([path, text], i) =>
        expect(placeholders(text), `${lang} ${path}`).toEqual(placeholders(english[i][1])),
      );
    });
    it(`${lang} keeps the leading and trailing spaces English relies on`, () => {
      const own = leaves(getDictionary(lang));
      own.forEach(([path, text], i) => {
        expect(text.startsWith(" "), `${lang} ${path}`).toBe(english[i][1].startsWith(" "));
        expect(text.endsWith(" "), `${lang} ${path}`).toBe(english[i][1].endsWith(" "));
      });
    });
    it(`${lang} has no empty text`, () => {
      for (const [path, text] of leaves(getDictionary(lang))) expect(text.trim(), `${lang} ${path}`).not.toBe("");
    });
  }
});
