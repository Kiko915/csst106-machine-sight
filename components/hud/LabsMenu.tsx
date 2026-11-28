"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { useUI } from "@/lib/scroll/state";
import { getLenis } from "@/lib/scroll/lenis";
import { LABS, STATUS_LABEL, labHref, pad2 } from "@/lib/labs/meta";
import { site } from "@/lib/site";
import { TransitionLink } from "@/components/transition/TransitionLink";
import { prefersReducedMotion } from "@/lib/useReducedMotion";

/**
 * Full-screen lab index, reachable from the LABS button on every page so the
 * instructor is never more than two clicks from any activity.
 */
export function LabsMenu() {
  const open = useUI((s) => s.menuOpen);
  const setOpen = useUI((s) => s.setMenuOpen);
  const root = useRef<HTMLDivElement>(null);
  const firstLink = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduce = prefersReducedMotion();
    const rows = el.querySelectorAll("[data-row]");
    if (open) {
      getLenis()?.stop();
      gsap.set(el, { display: "flex" });
      if (reduce) {
        gsap.set(el, { clipPath: "inset(0% 0% 0% 0%)" });
        gsap.set(rows, { opacity: 1, y: 0 });
      } else {
        gsap.fromTo(el, { clipPath: "inset(0% 0% 100% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.7, ease: "power4.inOut" });
        gsap.fromTo(rows, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.04, delay: 0.25, ease: "power3.out" });
      }
      const t = setTimeout(() => firstLink.current?.focus(), 300);
      return () => clearTimeout(t);
    }
    getLenis()?.start();
    if (reduce) {
      gsap.set(el, { display: "none" });
    } else {
      gsap.to(el, {
        clipPath: "inset(100% 0% 0% 0%)",
        duration: 0.55,
        ease: "power4.inOut",
        onComplete: () => {
          gsap.set(el, { display: "none" });
        },
      });
    }
  }, [open]);

  // Escape closes; Tab stays inside the overlay
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "Tab" && root.current) {
        const focusables = root.current.querySelectorAll<HTMLElement>("a, button");
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  return (
    <div
      ref={root}
      id="labs-menu"
      role="dialog"
      aria-modal="true"
      aria-label="Laboratory activities"
      className="fixed inset-0 hidden flex-col bg-bg/97 backdrop-blur-sm"
      style={{ zIndex: "var(--z-menu)", clipPath: "inset(100% 0% 0% 0%)" }}
      data-lenis-prevent
    >
      {/* The HUD's Labs button sits under this overlay, so the dialog carries
          its own close control in the same spot. */}
      <div className="absolute right-0 top-0 z-10" style={{ padding: "var(--frame)" }}>
        <div className="p-[calc(var(--s)*16)] md:p-4">
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close the labs menu"
            className="detect t-label flex cursor-pointer items-center gap-2 py-2 pl-3 !text-ink-strong md:py-0"
          >
            <span className="detect-box" aria-hidden>
              <i />
              <i />
              <i />
              <i />
              <span className="detect-tag">close 0.99</span>
            </span>
            Close <span className="text-[16px] leading-none text-accent">×</span>
          </button>
        </div>
      </div>
      <div className="frame-x flex min-h-0 flex-1 flex-col justify-center overflow-y-auto py-24">
        <nav aria-label="Labs" className="mx-auto w-full max-w-[1200px]">
          <ul>
            {LABS.map((lab, i) => (
              <li key={lab.slug} data-row className="border-t border-mute/60 last:border-b">
                <TransitionLink
                  ref={i === 0 ? firstLink : undefined}
                  href={labHref(lab)}
                  transitionLabel={`Lab ${pad2(lab.number)}`}
                  className="group grid grid-cols-12 items-baseline gap-x-4 py-3 md:py-4"
                >
                  <span className="t-meta col-span-2 md:col-span-1">{pad2(lab.number)}</span>
                  <span className="col-span-10 font-mono text-[22px] font-bold uppercase leading-none tracking-tight text-ink-strong transition-colors duration-300 group-hover:text-accent md:col-span-6 md:text-[34px]">
                    {lab.title}
                  </span>
                  <span className="t-meta hidden md:col-span-4 md:block">{lab.techniques.slice(0, 3).join(", ")}</span>
                  <span className="t-meta hidden text-right md:col-span-1 md:block">{STATUS_LABEL[lab.status]}</span>
                </TransitionLink>
              </li>
            ))}
          </ul>
          <div data-row className="mt-10 flex flex-wrap items-baseline gap-x-8 gap-y-3">
            <TransitionLink href="/" tag="home" className="t-label !text-ink-strong">
              Home
            </TransitionLink>
            <TransitionLink href="/labs" tag="index" className="t-label !text-ink-strong">
              All labs
            </TransitionLink>
            <TransitionLink href="/about" tag="about" className="t-label !text-ink-strong">
              About
            </TransitionLink>
            <a href={site.repo || site.github} target="_blank" rel="noreferrer" className="t-label !text-ink-strong hover:!text-accent">
              GitHub
            </a>
          </div>
        </nav>
      </div>
    </div>
  );
}
