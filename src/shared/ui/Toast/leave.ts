import { cssMs } from "@/shared/ui/Sheet/leave";

/**
 * Lets a toast that React has just removed fade out over --motion-toast-out, easing in. Its
 * parents unmount it when Undo is pressed or the time runs out, so a copy stays on the page
 * where the toast was: inert and hidden from assistive technology, without ids or roles.
 * Under reduced motion the token is 0 and there is no copy.
 *
 * When a newer toast replaces it, the copy goes into the toast's parent instead, so it paints under
 * the new one: a fixed copy just before it, at the same z-index; an inline one below the whole bar
 * (Save included) but over the bar's fill, so that parent must be a stacking context.
 *
 * Call it while the toast is still attached (a layout effect's cleanup), to read its place.
 * Pass `place` when the commit that removes it may also have moved it.
 */
export function leaveToast(toast: HTMLElement, place?: DOMRect) {
  if (typeof toast.animate !== "function") return;
  const root = getComputedStyle(document.documentElement);
  const duration = cssMs(root.getPropertyValue("--motion-toast-out"));
  if (!(duration > 0)) return;

  const { left, top, width, height } = place ?? toast.getBoundingClientRect();
  const ghost = toast.cloneNode(true) as HTMLElement;
  for (const el of [ghost, ...Array.from(ghost.querySelectorAll<HTMLElement>("*"))]) {
    el.removeAttribute("role");
    el.removeAttribute("tabindex");
  }
  ghost.setAttribute("aria-hidden", "true");
  ghost.inert = true;
  Object.assign(ghost.style, {
    position: "fixed",
    inset: "auto",
    margin: "0",
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    height: `${height}px`,
    animation: "none",
    pointerEvents: "none",
  });

  const inline = toast.classList.contains("toast--inline");
  const parent = toast.parentElement;

  // After the commit: a toast still on the page (a development double mount) leaves no copy.
  queueMicrotask(() => {
    if (toast.isConnected) return;
    // A parent that left the page still holds the old toast, which is no replacement.
    const next = parent?.isConnected ? parent.querySelector(":scope > .toast:not([aria-hidden])") : null;
    if (next) {
      if (inline) ghost.style.zIndex = "-1";
      next.before(ghost);
    } else {
      document.body.appendChild(ghost);
    }
    const fade = ghost.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration,
      easing: root.getPropertyValue("--ease-leave").trim() || "ease-in",
      fill: "forwards",
    });
    fade.onfinish = fade.oncancel = () => ghost.remove();
  });
}
