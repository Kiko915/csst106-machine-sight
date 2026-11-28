"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { TransitionLink } from "@/components/transition/TransitionLink";
import { useUI } from "@/lib/scroll/state";
import { LABS } from "@/lib/labs/meta";
import { ScrollRuler } from "./ScrollRuler";

/**
 * The fixed viewfinder chrome: corner brackets, live frame-rate and viewport
 * readout, a REC timecode counting since load, the wordmark, the LABS button
 * and the scroll ruler. Text that changes every frame is written straight to
 * the DOM through refs so the HUD never re-renders React.
 */
export function Hud() {
  const fpsRef = useRef<HTMLSpanElement>(null);
  const sizeRef = useRef<HTMLSpanElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const menuOpen = useUI((s) => s.menuOpen);
  const setMenuOpen = useUI((s) => s.setMenuOpen);
  const pathname = usePathname();

  useEffect(() => {
    let frames = 0;
    let last = performance.now();
    const start = last;
    let raf = 0;

    const loop = (now: number) => {
      frames += 1;
      if (now - last >= 500) {
        const fps = Math.round((frames * 1000) / (now - last));
        if (fpsRef.current) fpsRef.current.textContent = `${String(fps).padStart(2, "0")} fps`;
        frames = 0;
        last = now;
        const secs = Math.floor((now - start) / 1000);
        const hh = String(Math.floor(secs / 3600)).padStart(2, "0");
        const mm = String(Math.floor((secs % 3600) / 60)).padStart(2, "0");
        const ss = String(secs % 60).padStart(2, "0");
        if (timeRef.current) timeRef.current.textContent = `${hh}:${mm}:${ss}`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onResize = () => {
      if (sizeRef.current) sizeRef.current.textContent = `${window.innerWidth}×${window.innerHeight}`;
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-0"
      style={{ zIndex: "var(--z-hud)", padding: "var(--frame)" }}
    >
      <div className="relative h-full w-full">
        <Bracket className="left-0 top-0 border-l border-t" />
        <Bracket className="right-0 top-0 border-r border-t" />
        <Bracket className="bottom-0 left-0 border-b border-l" />
        <Bracket className="bottom-0 right-0 border-b border-r" />

        <div className="absolute left-0 top-0 flex flex-col gap-1.5 p-[calc(var(--s)*16)] md:p-4">
          <TransitionLink
            href="/"
            className="detect pointer-events-auto t-label !text-ink-strong"
            tag="home"
            aria-label="Machine Sight, home"
          >
            Machine Sight
          </TransitionLink>
          <div className="t-meta flex flex-col leading-tight">
            <span ref={fpsRef}>-- fps</span>
            <span ref={sizeRef}>0×0</span>
          </div>
        </div>

        <div className="absolute right-0 top-0 flex flex-col items-end gap-1.5 p-[calc(var(--s)*16)] md:p-4">
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-expanded={menuOpen}
            aria-controls="labs-menu"
            className="detect pointer-events-auto t-label cursor-pointer !text-ink-strong"
          >
            <span className="detect-box" aria-hidden>
              <i />
              <i />
              <i />
              <i />
              <span className="detect-tag">{menuOpen ? "close 0.99" : "menu 0.97"}</span>
            </span>
            {menuOpen ? "Close" : "Labs"}{" "}
            <span className="text-accent">[{String(LABS.length).padStart(2, "0")}]</span>
          </button>
          <div className="t-meta flex items-center gap-1.5">
            <span className="rec-dot inline-block h-[6px] w-[6px] rounded-full bg-accent" aria-hidden />
            <span ref={timeRef}>00:00:00</span>
          </div>
        </div>

        {pathname === "/" ? <ScrollRuler /> : null}
      </div>
    </div>
  );
}

function Bracket({ className }: { className: string }) {
  return (
    <div
      aria-hidden
      className={`absolute h-[calc(var(--s)*32)] w-[calc(var(--s)*32)] border-mute ${className}`}
    />
  );
}
