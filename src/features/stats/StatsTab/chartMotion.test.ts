import { describe, expect, it } from "vitest";
import { lineAnimation } from "./chartMotion";

const tokens = (values: Record<string, string>) => (name: string) => values[name] ?? "";

describe("lineAnimation", () => {
  const full = tokens({
    "--motion-draw": "600ms",
    "--motion-morph": "300ms",
    "--ease-arrive": " cubic-bezier(0.2, 0.8, 0.2, 1)",
  });

  it("reads the draw and morph durations and the arriving easing from the tokens", () => {
    expect(lineAnimation("draw", full)).toEqual({
      active: true,
      duration: 600,
      easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
    });
    expect(lineAnimation("morph", full)).toMatchObject({ active: true, duration: 300 });
  });

  it("is off when the token is 0ms, as under reduced motion", () => {
    const reduced = tokens({ "--motion-draw": "0ms", "--motion-morph": "0ms" });
    expect(lineAnimation("draw", reduced).active).toBe(false);
    expect(lineAnimation("morph", reduced).active).toBe(false);
  });

  it("is off where the tokens cannot be read", () => {
    expect(lineAnimation("draw", tokens({}))).toMatchObject({ active: false, duration: 0 });
  });
});
