import { RefObject, useLayoutEffect } from "react";

const MIN_WORD_SIZE = 16;

/**
 * Keeps the element's text no taller than `lines` lines of its CSS type size, at the
 * largest size that allows. The size never drops below the one at which `maxLines`
 * lines fill that height; text that still does not fit there gets `data-clamp` so CSS
 * can cut it. A word is never split to make it fit: the size also shrinks until the
 * widest word fits the width, down to `MIN_WORD_SIZE`; only below that may a word break.
 * The CSS line-height must be unitless so it scales with the size. It fits
 * again when the text, the parent's width or the web font changes.
 */
export function useFitLines(ref: RefObject<HTMLElement | null>, text: string, lines: number, maxLines: number) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let live = true;
    const fit = () => {
      if (!live) return;
      el.style.fontSize = "";
      el.style.overflowWrap = "normal";
      delete el.dataset.clamp;
      const style = getComputedStyle(el);
      const full = parseFloat(style.fontSize);
      // With wrapping inside words off, a word wider than the box overflows it.
      const wordsFit = (size: number) => {
        el.style.fontSize = `${size}px`;
        return el.scrollWidth <= el.clientWidth + 0.5;
      };
      let max = full;
      if (!wordsFit(full)) {
        if (wordsFit(MIN_WORD_SIZE)) {
          let lo = MIN_WORD_SIZE;
          let hi = full;
          while (hi - lo > 0.5) {
            const mid = (lo + hi) / 2;
            if (wordsFit(mid)) lo = mid;
            else hi = mid;
          }
          max = lo;
        } else {
          // No readable size holds the word: let it break rather than overflow.
          max = MIN_WORD_SIZE;
          el.style.overflowWrap = "";
        }
      }
      el.style.fontSize = "";
      const leading = parseFloat(style.lineHeight) / full;
      const height = lines * leading * full;
      const fits = (size: number) => {
        el.style.fontSize = `${size}px`;
        const lineHeight = leading * size;
        return Math.round(el.scrollHeight / lineHeight) * lineHeight <= height + 0.5;
      };
      if (fits(max)) {
        el.style.fontSize = max === full ? "" : `${max}px`;
        el.style.overflowWrap = "";
        return;
      }
      const min = Math.min(height / (maxLines * leading), max);
      if (!fits(min)) {
        el.dataset.clamp = "";
        el.style.overflowWrap = "";
        return;
      }
      // Fewer lines only ever need a smaller size, so the fit is monotonic.
      let lo = min;
      let hi = max;
      while (hi - lo > 0.5) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) lo = mid;
        else hi = mid;
      }
      el.style.fontSize = `${lo}px`;
      el.style.overflowWrap = "";
    };
    fit();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    if (el.parentElement) observer?.observe(el.parentElement);
    document.fonts?.ready.then(fit);
    return () => {
      live = false;
      observer?.disconnect();
    };
  }, [ref, text, lines, maxLines]);
}
