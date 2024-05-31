import { describe, expect, it, vi } from "vitest";
import { splitFileName } from "./fileName";

describe("splitFileName", () => {
  it("cuts before the last six characters", () => {
    expect(splitFileName("gym_data_2026-09-22.csv")).toEqual(["gym_data_2026-09-", "22.csv"]);
    expect(splitFileName("my backup.v2.final.csv")).toEqual(["my backup.v2.fin", "al.csv"]);
    expect(splitFileName("withoutextension")).toEqual(["withoutext", "ension"]);
  });

  it("keeps a short name whole", () => {
    expect(splitFileName("a.csv")).toEqual(["", "a.csv"]);
    expect(splitFileName("")).toEqual(["", ""]);
  });

  it("still splits where the browser has no Segmenter", () => {
    vi.stubGlobal("Intl", {});
    expect(splitFileName("gym_data.csv")).toEqual(["gym_da", "ta.csv"]);
    vi.unstubAllGlobals();
  });

  it("never cuts an emoji or an accented letter in half", () => {
    expect(splitFileName("legs👨‍👩‍👧e\u0301.csv")).toEqual(["legs", "👨‍👩‍👧e\u0301.csv"]);
  });
});
