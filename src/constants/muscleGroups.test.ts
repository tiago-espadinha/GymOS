import { describe, expect, it } from "vitest";
import { MUSCLE_GROUPS, muscleLabel } from "./muscleGroups";

describe("muscleLabel", () => {
  it("has a label for every built-in group", () => {
    for (const group of MUSCLE_GROUPS) expect(muscleLabel(group)).toBeTruthy();
  });
  it("shows a typed or imported group as stored", () => {
    expect(muscleLabel("Forearms")).toBe("Forearms");
    expect(muscleLabel("constructor")).toBe("constructor");
  });
});
