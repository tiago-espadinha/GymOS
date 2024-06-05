import { describe, expect, it } from "vitest";
import tabBarCss from "./TabBar.css?raw";

describe("TabBar.css motion", () => {
  it("slides the marker with a transform over --motion-tab, easing out", () => {
    expect(tabBarCss).toMatch(/animation: tabSlide var\(--motion-tab\) var\(--ease-arrive\)/);
    expect(tabBarCss).toMatch(
      /@keyframes tabSlide\s*{\s*from\s*{\s*transform: translateX\(var\(--slide-x\)\) scaleX\(var\(--slide-scale\)\);\s*}\s*}/,
    );
  });

  it("has no duration or easing of its own", () => {
    expect(tabBarCss).not.toMatch(/\d+ms/);
    expect(tabBarCss).not.toMatch(/cubic-bezier/);
  });
});
