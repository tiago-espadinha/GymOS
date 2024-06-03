import { cssMs } from "@/shared/ui/Sheet/leave";

/**
 * Fades a screen in over --motion-screen, easing out. Returns the animation so a newer switch
 * can cancel it; null when there is nothing to play (no Web Animations, or reduced motion,
 * where the token is 0).
 */
export function fadeIn(screen: HTMLElement | null): Animation | null {
  if (!screen || typeof screen.animate !== "function") return null;
  const root = getComputedStyle(document.documentElement);
  const duration = cssMs(root.getPropertyValue("--motion-screen"));
  if (!(duration > 0)) return null;
  return screen.animate(
    { opacity: [0, 1] },
    { duration, easing: root.getPropertyValue("--ease-arrive").trim() || "ease-out" },
  );
}
