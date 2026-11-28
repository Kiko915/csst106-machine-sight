"use client";

import { useEffect, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { story } from "@/lib/scroll/state";
import { scrollToTarget } from "@/lib/scroll/lenis";
import { LABS, labHref, pad2, type LabMeta } from "@/lib/labs/meta";
import { TransitionLink } from "@/components/transition/TransitionLink";

export const LAB_SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "theory", label: "Theory" },
  { id: "workbench", label: "Workbench" },
  { id: "procedure", label: "Procedure" },
  { id: "results-and-discussion", label: "Results" },
  { id: "questions", label: "Questions" },
  { id: "conclusion", label: "Conclusion" },
] as const;

/** Reports how far the lab hero has scrolled away, so the 3D emblem fades. */
export function LabHeroTracker() {
  useEffect(() => {
    const st = ScrollTrigger.create({
      trigger: "#lab-hero",
      start: "top top",
      end: "bottom top",
      onUpdate: (self) => {
        story.labHeroOut = self.progress;
      },
    });
    return () => {
      st.kill();
      story.labHeroOut = 0;
    };
  }, []);
  return null;
}

/**
 * Sticky section index plus the 01 to 07 lab switcher. The active section
 * follows the reader as they scroll.
 */
export function SectionNav({ current }: { current: LabMeta }) {
  const [active, setActive] = useState<string>("overview");

  // The active section is the last heading that has passed 30% of the viewport
  useEffect(() => {
    const st = ScrollTrigger.create({
      start: 0,
      end: "max",
      onUpdate: () => {
        const line = window.innerHeight * 0.3;
        let current: string = LAB_SECTIONS[0].id;
        for (const s of LAB_SECTIONS) {
          const el = document.getElementById(s.id);
          if (el && el.getBoundingClientRect().top < line) current = s.id;
        }
        setActive((prev) => (prev === current ? prev : current));
      },
    });
    return () => st.kill();
  }, []);

  return (
    <nav aria-label="Lab sections" className="sticky top-28 flex flex-col gap-10">
      <ul className="flex flex-col gap-2">
        {LAB_SECTIONS.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => scrollToTarget(`#${s.id}`, false, -110)}
              className={`group flex cursor-pointer items-center gap-2 font-sans text-[12px] font-semibold transition-colors ${
                active === s.id ? "text-accent" : "text-mute-2 hover:text-ink-strong"
              }`}
            >
              <span className={`h-px transition-all duration-300 ${active === s.id ? "w-5 bg-accent" : "w-2 bg-mute"}`} aria-hidden />
              {s.label}
            </button>
          </li>
        ))}
      </ul>
      <div>
        <p className="t-meta mb-2">Labs</p>
        <ul className="grid grid-cols-4 gap-1.5">
          {LABS.map((lab) => {
            const on = lab.slug === current.slug;
            return (
              <li key={lab.slug}>
                <TransitionLink
                  href={labHref(lab)}
                  transitionLabel={`Lab ${pad2(lab.number)}`}
                  aria-current={on ? "page" : undefined}
                  title={lab.title}
                  className={`block border py-1 text-center font-mono text-[11px] transition-colors ${
                    on ? "border-accent text-accent" : "border-mute text-ink hover:border-ink hover:text-ink-strong"
                  }`}
                >
                  {pad2(lab.number)}
                </TransitionLink>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
