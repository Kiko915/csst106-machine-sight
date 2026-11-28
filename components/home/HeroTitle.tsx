"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";
import { useUI } from "@/lib/scroll/state";
import { prefersReducedMotion } from "@/lib/useReducedMotion";

gsap.registerPlugin(SplitText);

/**
 * The hero wordmark. Characters rise out of a mask once the preloader has
 * finished; with reduced motion it simply appears.
 */
export function HeroTitle({ text, className = "" }: { text: string; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const booted = useUI((s) => s.booted);

  useEffect(() => {
    const el = ref.current;
    if (!el || !booted) return;
    if (prefersReducedMotion()) {
      gsap.set(el, { autoAlpha: 1 });
      return;
    }
    gsap.set(el, { autoAlpha: 1 });
    const split = SplitText.create(el, { type: "words,chars", mask: "chars" });
    const tween = gsap.from(split.chars, {
      yPercent: 110,
      duration: 1.1,
      ease: "power4.out",
      stagger: 0.035,
      delay: 0.1,
    });
    return () => {
      tween.kill();
      split.revert();
    };
  }, [booted]);

  return (
    <h1 ref={ref} className={`invisible ${className}`} aria-label={text}>
      {text}
    </h1>
  );
}
