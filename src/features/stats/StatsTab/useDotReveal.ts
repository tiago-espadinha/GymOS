import { useEffect, type RefObject } from "react";

/** The drawn share of the line (1 once drawn), read from the dash Recharts animates. */
function drawnShare(path: Element) {
  const [drawn, length] = (path.getAttribute("stroke-dasharray") ?? "").split(/[\s,]+/).map(parseFloat);
  return length ? drawn / length : 1;
}

/** Each vertex's share of the polyline's length, from its path data ("M x,y L x,y ..."). */
function vertexShares(path: Element) {
  const pairs = [...(path.getAttribute("d") ?? "").matchAll(/(-?[\d.]+(?:e-?\d+)?)[ ,](-?[\d.]+(?:e-?\d+)?)/g)];
  let total = 0;
  let previous: number[] | undefined;
  const along = pairs.map((m) => {
    const at = [parseFloat(m[1]), parseFloat(m[2])];
    if (previous) total += Math.hypot(at[0] - previous[0], at[1] - previous[1]);
    previous = at;
    return total;
  });
  return along.map((a) => (total ? a / total : 1));
}

/**
 * While the line draws, shows each session dot once the line reaches it. The CSS hides the dots
 * under `data-drawing`; this shows them one by one and calls done when the draw ends. `ms` bounds
 * the wait where the draw never starts.
 */
export function useDotReveal(
  box: RefObject<HTMLElement | null>,
  drawing: boolean,
  drawKey: string,
  ms: number,
  done: () => void,
) {
  useEffect(() => {
    if (!drawing || !box.current) return;
    const root = box.current;
    let frame = 0;
    let sawDraw = false;
    const giveUp = performance.now() + ms * 2 + 500;
    const tick = () => {
      const path = root.querySelector(".recharts-line-curve");
      const dots = root.querySelectorAll<SVGElement>("[data-kind]");
      if (path) {
        const shares = vertexShares(path); // each frame: a morph or a resize moves the vertices
        const share = drawnShare(path);
        sawDraw ||= share < 1; // until then the dash is not set yet: show nothing
        const aligned = shares.length === dots.length;
        dots.forEach((dot, i) => {
          dot.style.visibility = !aligned || (sawDraw && share >= shares[i] - 0.001) ? "visible" : "hidden";
        });
        if ((sawDraw && share >= 1) || !aligned) return done();
      }
      if (performance.now() > giveUp) return done();
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(frame);
      root.querySelectorAll<SVGElement>("[data-kind]").forEach((dot) => (dot.style.visibility = ""));
    };
  }, [box, drawing, drawKey, ms, done]);
}
