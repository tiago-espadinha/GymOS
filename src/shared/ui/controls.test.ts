import { createElement } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Select } from "./Select";
import { Switch } from "./Switch";
import { Toast } from "./Toast";
import { cssOf } from "./testCss";

const noop = () => {};

describe("Select", () => {
  const html = render(
    createElement(Select, { label: "Muscle group", value: "Legs", options: ["Chest", "Legs"], onChange: noop }),
  );

  it("is a button that announces a listbox and is named by its label and value", () => {
    expect(html).toContain('aria-haspopup="listbox"');
    expect(html).toContain('aria-expanded="false"');
    const [labelId, valueId] = /aria-labelledby="([^" ]+) ([^"]+)"/.exec(html)!.slice(1);
    expect(html).toMatch(new RegExp(`id="${labelId}"[^>]*>Muscle group<`));
    expect(html).toMatch(new RegExp(`id="${valueId}"[^>]*>Legs<`));
  });

  it("keeps its options closed until opened", () => {
    expect(html).not.toContain('role="listbox"');
  });

  it("is inset black with the nested radius, field height and the accent focus border", () => {
    const css = cssOf("Select");
    expect(css).toMatch(/\.select__button\s*{[^}]*background: var\(--color-surface-inset\)/);
    expect(css).toMatch(/\.select__button\s*{[^}]*border-radius: var\(--radius-nested\)/);
    expect(css).toMatch(/\.select__button\s*{[^}]*min-height: var\(--size-field\)/);
    expect(css).toMatch(/\.select__button:focus-visible\s*{[^}]*border-color: var\(--color-accent\)/);
    expect(css).toMatch(/\.select__chevron\s*{[^}]*color: var\(--color-text-muted\)/);
  });
});

describe("Switch", () => {
  it("is a switch button whose state is aria-checked", () => {
    const on = render(
      createElement(Switch, {
        label: "Track weight",
        description: "Log kg with each set",
        checked: true,
        onChange: noop,
      }),
    );
    expect(on).toContain('role="switch"');
    expect(on).toContain('aria-checked="true"');
    expect(on).toContain(">Track weight<");
    expect(on).toContain(">Log kg with each set<");
    expect(render(createElement(Switch, { label: "x", checked: false, onChange: noop }))).toContain(
      'aria-checked="false"',
    );
  });

  it("reports the opposite state when pressed", () => {
    const onChange = vi.fn();
    const el = Switch({ label: "x", checked: true, onChange });
    el.props.onClick();
    expect(onChange).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("prints On or Off to match its state", () => {
    expect(render(createElement(Switch, { label: "x", checked: true, onChange: noop }))).toContain(">On<");
    expect(render(createElement(Switch, { label: "x", checked: false, onChange: noop }))).toContain(">Off<");
  });

  it("is a squared block: segment radius, square thumb, thumb moves right and the state reads on the accent", () => {
    const css = cssOf("Switch");
    expect(css).toMatch(/\.switch__track\s*{[^}]*border-radius: var\(--radius-segment\)/);
    expect(css).not.toContain("--radius-pill");
    expect(css).toMatch(
      /\.switch\[aria-checked='true'\] \.switch__thumb\s*{[^}]*transform: translateX\(var\(--size-switch-travel\)\)/,
    );
    expect(css).toMatch(/\.switch\[aria-checked='true'\] \.switch__state\s*{[^}]*color: var\(--color-on-accent\)/);
  });

  it("slides the thumb and blends the colours over the switch motion token", () => {
    const css = cssOf("Switch");
    expect(css).toMatch(
      /\.switch__thumb\s*{[^}]*transition:\s*transform var\(--motion-switch\)[^}]*background-color var\(--motion-switch\)/,
    );
    expect(css).toMatch(
      /\.switch__track\s*{[^}]*transition:\s*background-color var\(--motion-switch\)[^}]*border-color var\(--motion-switch\)/,
    );
  });

  it("turns accent when on and has a 44px+ row", () => {
    const css = cssOf("Switch");
    expect(css).toMatch(/\.switch\[aria-checked='true'\] \.switch__track\s*{[^}]*background: var\(--color-accent\)/);
    expect(css).toMatch(/\.switch\s*{[^}]*min-height: var\(--size-row-summary\)/);
  });
});

describe("Toast inline", () => {
  it("can sit in the flow of a sticky bar", () => {
    const html = render(
      createElement(Toast, {
        message: "Exercise 2 removed",
        actionLabel: "Undo",
        onAction: noop,
        onDismiss: noop,
        inline: true,
      }),
    );
    expect(html).toContain('class="toast toast--inline"');
    expect(cssOf("Toast")).toMatch(/\.toast--inline\s*{[^}]*position: static/);
  });
});
