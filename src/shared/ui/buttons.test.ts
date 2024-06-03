import { createElement } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "./Button";
import { IconButton } from "./IconButton";
import { cssOf } from "./testCss";

const button = (props: Parameters<typeof Button>[0], label = "Go") => render(createElement(Button, props, label));

describe("Button", () => {
  it("is a non-submitting button unless told otherwise", () => {
    expect(button({ kind: "primary" })).toContain('type="button"');
    expect(button({ kind: "pill", type: "submit" })).toContain('type="submit"');
  });

  it.each([
    ["primary", "light"],
    ["secondary", "default"],
    ["pill", "white"],
  ] as const)("is %s in the %s tone by default", (kind, tone) => {
    expect(button({ kind })).toContain(`button--${kind} button--${kind}-${tone}`);
  });

  it.each([
    ["primary", ["light", "dark", "accent"]],
    ["secondary", ["default", "danger"]],
    ["pill", ["accent", "white", "outline-white", "outline-black", "outline-danger"]],
  ] as const)("styles every %s tone", (kind, tones) => {
    for (const tone of tones) {
      const props = { kind, tone } as Parameters<typeof Button>[0];
      expect(button(props)).toContain(`button--${kind}-${tone}`);
      // The default secondary tone is the base style; every other tone has its own rule.
      if (!(kind === "secondary" && tone === "default")) expect(cssOf("Button")).toContain(`.button--${kind}-${tone}`);
    }
  });

  it("uses the real disabled attribute", () => {
    expect(button({ kind: "primary", disabled: true })).toContain('disabled=""');
  });

  it("has a danger secondary that is outlined, never filled", () => {
    expect(cssOf("Button")).toMatch(/\.button--secondary-danger\s*{[^}]*color: var\(--color-danger\)/);
    expect(cssOf("Button")).not.toMatch(/\.button--secondary-danger\s*{[^}]*background/);
  });

  it("is display type with a focus outline and a disabled style", () => {
    const css = cssOf("Button");
    expect(css).toMatch(/\.button\s*{[^}]*font-family: var\(--font-display\)/);
    expect(css).not.toContain("--font-body");
    expect(css).toMatch(/:focus-visible\s*{[^}]*outline: var\(--border-focus\)/);
    expect(css).toMatch(/:disabled\s*{[^}]*opacity: 0\.4/);
  });

  it("sizes each shape: 72 primary, 64 secondary, 44 compact pill at 24 type", () => {
    const css = cssOf("Button");
    expect(css).toMatch(/\.button--primary\s*{[^}]*min-height: var\(--size-action-primary\)/);
    expect(css).toMatch(/\.button--secondary\s*{[^}]*min-height: var\(--size-action\)/);
    expect(css).toMatch(/\.button--pill\s*{[^}]*min-height: var\(--size-control\)/);
    expect(css).toMatch(/\.button--pill\s*{[^}]*font-size: var\(--text-button-compact\)/);
  });
});

describe("IconButton", () => {
  it("is a named, non-submitting button around a hidden icon", () => {
    const html = render(createElement(IconButton, { icon: "more", "aria-label": "Session actions" }));
    expect(html).toContain('type="button"');
    expect(html).toContain('aria-label="Session actions"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("icon-button--default");
  });

  it("is a 44 circle, or 72 beside a primary, with a grey outline and a focus ring", () => {
    const css = cssOf("IconButton");
    expect(css).toMatch(/\.icon-button\s*{[^}]*width: var\(--size-control\)/);
    expect(css).toMatch(/\.icon-button--large\s*{[^}]*width: var\(--size-action-primary\)/);
    expect(css).toMatch(/\.icon-button\s*{[^}]*border: var\(--border-chip\)/);
    expect(css).toMatch(/:focus-visible\s*{[^}]*outline: var\(--border-focus\)/);
    expect(css).toMatch(/:disabled\s*{[^}]*opacity: 0\.4/);
  });
});
