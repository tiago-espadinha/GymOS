import { describe, expect, it } from "vitest";
import { cssMs } from "./leave";
import sheetCss from "./Sheet.css?raw";

describe("cssMs", () => {
  it.each([
    ["180ms", 180],
    ["0ms", 0],
    [" 0.18s ", 180],
    ["2s", 2000],
  ])("reads %s as %d ms", (value, ms) => expect(cssMs(value)).toBe(ms));

  it.each(["", "none", "180", "5px"])("reads %j as not a time", (value) => expect(cssMs(value)).toBeNaN());
});

describe("Sheet.css", () => {
  it("has no backdrop", () => {
    expect(sheetCss).not.toMatch(/backdrop|scrim/i);
  });
});
