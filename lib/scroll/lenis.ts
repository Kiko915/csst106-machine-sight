import type Lenis from "lenis";

/**
 * Module-level handle to the single Lenis instance created by SmoothScroll.
 * Anything that needs to move the page (ruler ticks, menu, skip links) goes
 * through scrollToTarget so smooth and native scrolling behave the same.
 */
let instance: Lenis | null = null;

export function setLenis(lenis: Lenis | null) {
  instance = lenis;
}

export function getLenis() {
  return instance;
}

export function scrollToTarget(target: string | number | HTMLElement, immediate = false, offset = 0) {
  if (instance) {
    instance.scrollTo(target, { immediate, duration: 1.6, offset });
    return;
  }
  if (typeof target === "number") {
    window.scrollTo({ top: target, behavior: immediate ? "auto" : "smooth" });
    return;
  }
  const el = typeof target === "string" ? document.querySelector(target) : target;
  el?.scrollIntoView({ behavior: immediate ? "auto" : "smooth" });
}
