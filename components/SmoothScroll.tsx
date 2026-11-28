"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { setLenis, getLenis } from "@/lib/scroll/lenis";
import { story } from "@/lib/scroll/state";

gsap.registerPlugin(ScrollTrigger);

/**
 * One Lenis instance for the whole app, driven by the GSAP ticker so smooth
 * scrolling and ScrollTrigger share a single frame loop. Lenis honors
 * prefers-reduced-motion on its own (smoothing off, instant scrollTo).
 *
 * Also tracks the pointer into `story` for scene parallax.
 */
export function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    const lenis = new Lenis({ autoRaf: false, lerp: 0.09, wheelMultiplier: 0.9 });
    setLenis(lenis);
    lenis.on("scroll", ScrollTrigger.update);

    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const onPointer = (e: PointerEvent) => {
      story.pointerX = (e.clientX / window.innerWidth) * 2 - 1;
      story.pointerY = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    return () => {
      window.removeEventListener("pointermove", onPointer);
      gsap.ticker.remove(tick);
      lenis.destroy();
      setLenis(null);
    };
  }, []);

  // New route: start at the top and let every ScrollTrigger re-measure once
  // the incoming page has laid out.
  useEffect(() => {
    getLenis()?.scrollTo(0, { immediate: true, force: true });
    if (!getLenis()) window.scrollTo(0, 0);
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  return null;
}
