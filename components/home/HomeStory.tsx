"use client";

import { useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { story } from "@/lib/scroll/state";
import { HOME_SECTIONS } from "./chapters";

gsap.registerPlugin(ScrollTrigger);

const smooth = (t: number) => t * t * (3 - 2 * t);
const range = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));

/**
 * Wires the home sections to the 3D story. Each section reports its scroll
 * progress as a chapter coordinate, and text blocks marked with
 * data-reveal="in,out" fade in and out across that same progress.
 */
export function HomeStory() {
  useEffect(() => {
    const triggers = HOME_SECTIONS.map((section, index) => {
      const el = document.getElementById(section.id);
      if (!el) return null;
      const blocks = Array.from(el.querySelectorAll<HTMLElement>("[data-reveal]")).map((node) => {
        const [a, b] = (node.dataset.reveal ?? "0,1").split(",").map(Number);
        return { node, a, b };
      });
      // Reveal ranges are fractions of the pinned span (the sticky viewport is
      // released for the last 100vh of each section), so text has faded out
      // before it would start scrolling away.
      let pinned = 1;
      const measure = () => {
        pinned = Math.max(0.05, (el.offsetHeight - window.innerHeight) / el.offsetHeight);
      };
      measure();
      const apply = (progress: number) => {
        const p = Math.min(1, progress / pinned);
        for (const { node, a, b } of blocks) {
          const o = smooth(range(p, a, a + 0.07)) * (1 - smooth(range(p, b - 0.07, b)));
          node.style.opacity = String(o);
          node.style.transform = `translate3d(0, ${(1 - o) * 18}px, 0)`;
          node.style.visibility = o < 0.01 ? "hidden" : "visible";
        }
      };
      apply(0);
      return ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: "bottom top",
        onUpdate: (self) => {
          story.target = index + self.progress;
          apply(self.progress);
        },
        onRefresh: (self) => {
          measure();
          apply(self.progress);
        },
      });
    });
    ScrollTrigger.refresh();
    return () => triggers.forEach((t) => t?.kill());
  }, []);

  return null;
}
