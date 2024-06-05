import { cssMs } from "@/shared/ui/Sheet/leave";

export type LineMotion = "draw" | "morph";

export interface LineAnimation {
  /** False under reduced motion (the token is 0) and where tokens cannot be read. */
  active: boolean;
  duration: number;
  easing: string;
}

/** Reads a CSS custom property from the document root; the tests pass their own. */
export type TokenReader = (name: string) => string;

const rootToken: TokenReader = (name) => getComputedStyle(document.documentElement).getPropertyValue(name);

const TOKEN: Record<LineMotion, string> = { draw: "--motion-draw", morph: "--motion-morph" };

/**
 * How the Stats line animates: a draw (the line grows left to right) when an exercise shows or its
 * range changes, a morph (each point moves to its new height) when the metric changes. Both read
 * their duration from the motion tokens, which are 0 under reduced motion.
 */
export function lineAnimation(motion: LineMotion, token: TokenReader = rootToken): LineAnimation {
  const duration = cssMs(token(TOKEN[motion]));
  return {
    active: duration > 0,
    duration: duration > 0 ? duration : 0,
    easing: token("--ease-arrive").trim() || "ease-out",
  };
}
