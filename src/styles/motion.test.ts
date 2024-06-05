import { describe, expect, it } from "vitest";
import tokensCss from "./tokens.css?raw";

const durations = {
  "--motion-switch": "150ms",
  "--motion-segment": "150ms",
  "--motion-sheet-in": "240ms",
  "--motion-sheet-out": "180ms",
  "--motion-tab": "150ms",
  "--motion-screen": "120ms",
  "--motion-draw": "600ms",
  "--motion-morph": "300ms",
  "--motion-tick": "150ms",
  "--motion-toast-in": "150ms",
  "--motion-toast-out": "120ms",
  "--motion-fold": "180ms",
};

const [base, reduced] = [
  tokensCss.split("@media (prefers-reduced-motion: reduce)")[0],
  tokensCss.split("@media (prefers-reduced-motion: reduce)")[1],
];

describe("interface motion tokens", () => {
  it.each(Object.entries(durations))("%s is %s, and 0ms under reduced motion", (name, value) => {
    expect(base).toContain(`${name}: ${value};`);
    expect(reduced).toContain(`${name}: 0ms;`);
  });

  it("has one easing for arriving and one for leaving", () => {
    expect(base).toContain("--ease-arrive: cubic-bezier(0.2, 0.8, 0.2, 1);");
    expect(base).toContain("--ease-leave: cubic-bezier(0.55, 0, 0.9, 0.45);");
  });
});
