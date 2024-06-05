/** A CSS time such as "180ms" or "0.18s" in milliseconds; NaN for anything else. */
export function cssMs(value: string): number {
  const m = /^\s*(-?\d*\.?\d+)(ms|s)\s*$/.exec(value);
  if (!m) return NaN;
  return m[2] === "s" ? Number(m[1]) * 1000 : Number(m[1]);
}

// Sheet contents are styled from these (selected options and days, today, blocked month steps,
// a refused date), so the copy keeps them. The other aria-* go: most point at ids or name controls.
const LOOK_STATES = ["aria-pressed", "aria-selected", "aria-checked", "aria-current", "aria-disabled", "aria-invalid"];

/**
 * Lets a sheet that React has just removed finish its way down. The sheet's parents mount it
 * only while it is open, so it cannot stay in the tree: a copy stays on the page instead,
 * starting where the sheet was (halfway up, when it is closed while still opening), sliding
 * down over --motion-sheet-out and easing in. The copy is inert and hidden from assistive
 * technology, with no ids or roles, so it can't take a tap or focus or name a second dialog.
 * Under reduced motion the token is 0 and there is no copy.
 *
 * Call it while the sheet is still attached (a layout effect's cleanup), so its
 * transform and scroll can be read.
 */
export function leaveSheet(sheet: HTMLElement) {
  if (typeof sheet.animate !== "function") return;
  const root = getComputedStyle(document.documentElement);
  const duration = cssMs(root.getPropertyValue("--motion-sheet-out"));
  if (!(duration > 0)) return;

  // Read while the sheet is attached: a detached node reports no transform, size or scroll.
  const from = getComputedStyle(sheet).transform;
  const distance = sheet.getBoundingClientRect().height;
  const ghost = sheet.cloneNode(true) as HTMLElement;
  const source = [sheet, ...Array.from(sheet.querySelectorAll<HTMLElement>("*"))];
  const copies = [ghost, ...Array.from(ghost.querySelectorAll<HTMLElement>("*"))];
  const scrolled = source.map((el) => el.scrollTop);
  const focusWithin = source.map((el) => el.matches(":focus-within"));
  for (const el of copies) {
    el.removeAttribute("id");
    el.removeAttribute("role");
    el.removeAttribute("tabindex");
    el.removeAttribute("data-autofocus");
    for (const name of el.getAttributeNames()) {
      if (name.startsWith("aria-") && !LOOK_STATES.includes(name)) el.removeAttribute(name);
    }
  }
  // The copy can't hold focus, so what had it is marked for the styles that show it.
  copies.forEach((el, i) => el.toggleAttribute("data-focus-within", focusWithin[i]));
  ghost.setAttribute("aria-hidden", "true");
  ghost.inert = true;
  ghost.style.animation = "none";
  ghost.style.pointerEvents = "none";

  // After the commit: a sheet that is still on the page (a development double mount) leaves no copy.
  queueMicrotask(() => {
    if (sheet.isConnected) return;
    document.body.appendChild(ghost);
    copies.forEach((el, i) => {
      if (scrolled[i]) el.scrollTop = scrolled[i];
    });
    try {
      const slide = ghost.animate(
        [{ transform: from === "none" ? "translateY(0)" : from }, { transform: `translateY(${distance}px)` }],
        { duration, easing: root.getPropertyValue("--ease-leave").trim() || "ease-in", fill: "forwards" },
      );
      slide.onfinish = slide.oncancel = () => ghost.remove();
    } catch {
      ghost.remove();
    }
  });
}
