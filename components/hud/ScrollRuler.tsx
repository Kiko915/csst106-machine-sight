"use client";

import { useEffect, useRef, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { LABS, pad2 } from "@/lib/labs/meta";
import { scrollToTarget } from "@/lib/scroll/lenis";

const TICKS = 48;

/**
 * Bottom-center tick ruler. The caret tracks page progress; the numbered
 * marks jump straight to each lab chapter on the home page.
 */
export function ScrollRuler() {
  const caret = useRef<HTMLDivElement>(null);
  const [marks, setMarks] = useState<{ n: number; at: number; id: string }[]>([]);

  useEffect(() => {
    const measure = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max <= 0) return;
      setMarks(
        LABS.map((lab) => {
          const id = `lab-${pad2(lab.number)}`;
          const el = document.getElementById(id);
          const top = el ? el.getBoundingClientRect().top + window.scrollY : 0;
          return { n: lab.number, id, at: Math.min(1, top / max) };
        }),
      );
    };
    const st = ScrollTrigger.create({
      start: 0,
      end: "max",
      onUpdate: (self) => {
        if (caret.current) caret.current.style.left = `${self.progress * 100}%`;
      },
      onRefresh: measure,
    });
    measure();
    return () => st.kill();
  }, []);

  const jump = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY + el.offsetHeight * 0.45;
    scrollToTarget(top);
  };

  return (
    <div className="absolute bottom-0 left-1/2 w-[min(64vw,460px)] -translate-x-1/2 pb-[calc(var(--s)*16)] md:pb-4">
      <div className="relative h-[34px]">
        <div ref={caret} className="absolute top-0 -translate-x-1/2 text-[8px] leading-none text-mute-2" aria-hidden>
          ▼
        </div>
        {marks.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => jump(m.id)}
            className="pointer-events-auto absolute top-[9px] -translate-x-1/2 cursor-pointer px-1 font-sans text-[9px] font-semibold leading-none text-mute-2 transition-colors hover:text-accent focus-visible:text-accent"
            style={{ left: `${m.at * 100}%` }}
            aria-label={`Go to lab ${m.n}`}
          >
            {pad2(m.n)}
          </button>
        ))}
        <div className="absolute bottom-0 left-0 right-0 flex h-[10px] items-end justify-between" aria-hidden>
          {Array.from({ length: TICKS + 1 }, (_, i) => (
            <span key={i} className="w-px bg-mute" style={{ height: i % 8 === 0 ? 10 : 5 }} />
          ))}
        </div>
      </div>
    </div>
  );
}
