import { describe, expect, it } from "vitest";
import { en, fill, type Dictionary } from "./dictionary";
import { countNoun, countText } from "./lang";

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
