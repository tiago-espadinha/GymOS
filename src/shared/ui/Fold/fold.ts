import { cssMs } from "@/shared/ui/Sheet/leave";

// Styles select on these (SegmentedControl, Switch, the exercise name's error border), so the
// copy keeps them. The other aria-* go: most point at ids or name controls.
const LOOK_STATES = ["aria-pressed", "aria-checked", "aria-invalid"];

/**
 * Lets a row that is being removed fold away over --motion-fold, easing in, while the rows
 * below move up. React drops the row at once, so a copy takes its place in the list and
 * shrinks to nothing: inert and hidden from assistive technology, without ids or roles.
 * Height is the one property animated besides opacity, since the rows below follow it.
 * Under reduced motion the token is 0 and there is no copy.
 *
 * Call it from the click handler, before the removal, while the row is still attached.
 */
export function foldAway(row: HTMLElement | null) {
  const list = row?.parentElement;
  if (!row || !list || typeof row.animate !== "function") return;
  const root = getComputedStyle(document.documentElement);
  const duration = cssMs(root.getPropertyValue("--motion-fold"));
  if (!(duration > 0)) return;

  // A copy still folding would shadow the live rows' buttons and fields; it goes now.
  list.querySelectorAll(":scope > [data-fold-ghost]").forEach((old) => old.remove());
  const height = row.getBoundingClientRect().height;
  const index = Array.prototype.indexOf.call(list.children, row);
  // A flex list's gap goes with the row, so the rows below don't jump when the copy leaves.
  const gap = parseFloat(getComputedStyle(list).rowGap) || 0;
  const ghost = row.cloneNode(true) as HTMLElement;
  for (const el of [ghost, ...Array.from(ghost.querySelectorAll<HTMLElement>("*"))]) {
    el.removeAttribute("id");
    for (const name of el.getAttributeNames()) if (name.startsWith("data-")) el.removeAttribute(name);
    el.removeAttribute("role");
    el.removeAttribute("tabindex");
    for (const name of el.getAttributeNames()) {
      if (name.startsWith("aria-") && !LOOK_STATES.includes(name)) el.removeAttribute(name);
    }
  }
  ghost.setAttribute("aria-hidden", "true");
  ghost.dataset.foldGhost = "";
  ghost.style.boxSizing = "border-box";
  ghost.inert = true;
  ghost.style.overflow = "hidden";
  ghost.style.pointerEvents = "none";

  // The list keeps its height until the copy is in. A shorter page, read in between, would move the
  // scroll position at once.
  list.style.minHeight = `${list.getBoundingClientRect().height}px`;

  // Before the next paint, after the commit: a row still on the page (a refused removal) or a list that went too leaves no copy.
  requestAnimationFrame(() => {
    list.style.minHeight = "";
    if (row.isConnected || !list.isConnected) return;
    list.insertBefore(ghost, list.children[index] ?? null);
    const fold = ghost.animate(
      [
        { height: `${height}px`, opacity: 1 },
        {
          height: "0px",
          minHeight: "0px",
          paddingBlock: "0px",
          borderBlockWidth: "0px",
          marginBottom: `${-gap}px`,
          opacity: 0,
        },
      ],
      { duration, easing: root.getPropertyValue("--ease-leave").trim() || "ease-in", fill: "forwards" },
    );
    fold.onfinish = fold.oncancel = () => ghost.remove();
  });
}
