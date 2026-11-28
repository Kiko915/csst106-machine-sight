"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { gsap } from "gsap";
import { useUI } from "@/lib/scroll/state";
import { prefersReducedMotion } from "@/lib/useReducedMotion";

const COLS = 9;
const ROWS = 6;
const SESSION_KEY = "ms-booted";

const noopSubscribe = () => () => {};
const seenThisSession = () => !!sessionStorage.getItem(SESSION_KEY);

/**
 * First-visit loader: a camera calibration checkerboard whose squares fill
 * in as the counter climbs. Completes when the WebGL scene reports ready
 * (or after a timeout) and fonts have loaded. Shown once per session.
 */
export function Preloader() {
  const root = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const cells = useRef<(HTMLDivElement | null)[]>([]);
  const [gone, setGone] = useState(false);
  // False during SSR and hydration, then the real session value
  const skip = useSyncExternalStore(noopSubscribe, seenThisSession, () => false);
  const setBooted = useUI((s) => s.setBooted);

  useEffect(() => {
    if (skip) {
      setBooted();
      return;
    }

    const progress = { v: 0 };
    let shown = -1;
    const render = () => {
      const pct = Math.round(progress.v * 100);
      if (counter.current) counter.current.textContent = String(pct).padStart(3, "0");
      const lit = Math.floor(progress.v * COLS * ROWS);
      if (lit !== shown) {
        cells.current.forEach((el, i) => {
          if (!el) return;
          const dark = (Math.floor(i / COLS) + (i % COLS)) % 2 === 0;
          el.style.background = i < lit && dark ? "var(--color-ink)" : "transparent";
        });
        shown = lit;
      }
    };

    const started = performance.now();
    const minDuration = prefersReducedMotion() ? 300 : 1400;
    const tween = gsap.to(progress, { v: 0.86, duration: minDuration / 1000, ease: "power1.out", onUpdate: render });

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      tween.kill();
      gsap.to(progress, {
        v: 1,
        duration: 0.35,
        ease: "power2.out",
        onUpdate: render,
        onComplete: () => {
          sessionStorage.setItem(SESSION_KEY, "1");
          setBooted();
          gsap.to(root.current, {
            autoAlpha: 0,
            duration: 0.6,
            delay: 0.15,
            ease: "power2.inOut",
            onComplete: () => setGone(true),
          });
        },
      });
    };

    const check = () => {
      const elapsed = performance.now() - started;
      const ready = useUI.getState().sceneReady || elapsed > 3500;
      if (ready && elapsed >= minDuration) finish();
    };
    const fontsReady = document.fonts?.ready ?? Promise.resolve();
    let interval = 0;
    fontsReady.then(() => {
      interval = window.setInterval(check, 100);
    });

    return () => {
      window.clearInterval(interval);
      tween.kill();
    };
  }, [skip, setBooted]);

  if (gone || skip) return null;

  return (
    <div
      ref={root}
      role="status"
      aria-label="Loading"
      className="fixed inset-0 flex flex-col items-center justify-center gap-8 bg-bg"
      style={{ zIndex: "var(--z-preloader)" }}
    >
      <div
        className="grid border border-mute"
        style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)`, width: "min(46vw, 300px)", aspectRatio: `${COLS} / ${ROWS}` }}
      >
        {Array.from({ length: COLS * ROWS }, (_, i) => (
          <div
            key={i}
            ref={(el) => {
              cells.current[i] = el;
            }}
            className="border-[0.5px] border-mute/40 transition-colors duration-150"
          />
        ))}
      </div>
      <div className="flex w-[min(46vw,300px)] items-baseline justify-between">
        <span className="t-label">Calibrating sensor</span>
        <span className="t-meta !text-ink">
          <span ref={counter}>000</span>%
        </span>
      </div>
    </div>
  );
}
