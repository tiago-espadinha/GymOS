import { useLayoutEffect, useRef } from "react";

/** Whether a figure and its unit are too wide to share a line. */
function unitWraps(value: HTMLElement): boolean {
  const unit = value.querySelector(".progressStatUnit");
  if (!unit) return false;
  const width = (el: Element) => el.getBoundingClientRect().width;
  const gap = parseFloat(getComputedStyle(value).columnGap);
  return width(value.querySelector(".progressStatFigure")!) + gap + width(unit) > width(value);
}

/**
 * Keeps the stat units level: when one does not fit beside its figure, the row is marked
 * data-units="below" and both go underneath. CSS cannot share a wrap between two columns.
 */
export function useLevelUnits() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const row = ref.current;
    if (!row) return;
    const level = () => {
      const below = [...row.querySelectorAll<HTMLElement>(".progressStatValue")].some(unitWraps);
      if (below) row.dataset.units = "below";
      else delete row.dataset.units;
    };
    level();
    // Later size changes (a resize, the web font arriving) wait a frame: levelling changes the
    // row's own height, which a ResizeObserver must not do while it is still reporting.
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(level);
    });
    [row, ...row.querySelectorAll(".progressStatFigure, .progressStatUnit")].forEach((el) => observer.observe(el));
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  });
  return ref;
}
