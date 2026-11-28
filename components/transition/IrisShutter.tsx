"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { gsap } from "gsap";
import { useTransitionStore } from "./store";
import { useUI } from "@/lib/scroll/state";
import { prefersReducedMotion } from "@/lib/useReducedMotion";

const BLADES = 8;

/**
 * Page transition drawn as a camera iris. Each blade is a half-plane whose
 * edge sits at distance `d` from the screen center; together the blades
 * leave an octagonal opening that closes to nothing at d = 0. A slight
 * twist while closing gives the spiral motion of a real diaphragm.
 */
export function IrisShutter() {
  const router = useRouter();
  const pathname = usePathname();
  const svgRef = useRef<SVGSVGElement>(null);
  const bladesRef = useRef<(SVGPolygonElement | null)[]>([]);
  const labelRef = useRef<HTMLDivElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);
  const state = useRef({ open: 1 });
  const pendingHref = useTransitionStore((s) => s.pendingHref);
  const label = useTransitionStore((s) => s.label);
  const clear = useTransitionStore((s) => s.clear);
  const setShutter = useUI((s) => s.setShutter);
  const setMenuOpen = useUI((s) => s.setMenuOpen);
  const navigatingTo = useRef<string | null>(null);

  const draw = () => {
    const svg = svgRef.current;
    if (!svg) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const cx = w / 2;
    const cy = h / 2;
    const max = Math.hypot(w, h) / 2 + 40;
    const open = state.current.open;
    svg.style.display = open >= 0.999 ? "none" : "block";
    const d = open * max - 2;
    const big = max * 3;
    const twist = (1 - open) * 0.55;
    bladesRef.current.forEach((poly, i) => {
      if (!poly) return;
      const a = (i / BLADES) * Math.PI * 2 + twist;
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      const tx = -ny;
      const ty = nx;
      const pts = [
        [d, -big],
        [big, -big],
        [big, big],
        [d, big],
      ].map(([u, v]) => `${cx + nx * u + tx * v},${cy + ny * u + ty * v}`);
      poly.setAttribute("points", pts.join(" "));
    });
  };

  useEffect(() => {
    draw();
    window.addEventListener("resize", draw);
    return () => window.removeEventListener("resize", draw);
  }, []);

  // Close, then navigate
  useEffect(() => {
    if (!pendingHref) return;
    const reduce = prefersReducedMotion();
    setShutter("closing");
    navigatingTo.current = pendingHref;
    if (labelRef.current) labelRef.current.textContent = label ?? "";

    const done = () => {
      setShutter("closed");
      setMenuOpen(false);
      router.push(pendingHref);
    };

    if (reduce) {
      gsap.to(fadeRef.current, { autoAlpha: 1, duration: 0.2, onComplete: done });
    } else {
      gsap.to(state.current, { open: 0, duration: 0.6, ease: "power3.inOut", onUpdate: draw, onComplete: done });
      gsap.to(labelRef.current, { autoAlpha: 1, duration: 0.3, delay: 0.35 });
    }
  }, [pendingHref, label, router, setMenuOpen, setShutter]);

  // Open once the new route has rendered
  useEffect(() => {
    if (!navigatingTo.current) return;
    if (pathname !== navigatingTo.current.split("#")[0].split("?")[0]) return;
    navigatingTo.current = null;
    clear();
    setShutter("opening");
    const reduce = prefersReducedMotion();
    const finish = () => setShutter("idle");
    const t = setTimeout(() => {
      if (reduce) {
        gsap.to(fadeRef.current, { autoAlpha: 0, duration: 0.25, onComplete: finish });
      } else {
        gsap.to(labelRef.current, { autoAlpha: 0, duration: 0.2 });
        gsap.to(state.current, { open: 1, duration: 0.85, ease: "power3.out", onUpdate: draw, onComplete: finish });
      }
    }, 120);
    return () => clearTimeout(t);
  }, [pathname, clear, setShutter]);

  return (
    <>
      <svg
        ref={svgRef}
        aria-hidden
        className="pointer-events-auto fixed inset-0 h-full w-full"
        style={{ zIndex: "var(--z-shutter)", display: "none" }}
      >
        {Array.from({ length: BLADES }, (_, i) => (
          <polygon
            key={i}
            ref={(el) => {
              bladesRef.current[i] = el;
            }}
            fill="#121111"
            stroke="#555555"
            strokeWidth={1}
          />
        ))}
      </svg>
      <div
        ref={labelRef}
        aria-hidden
        className="t-label pointer-events-none invisible fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-0"
        style={{ zIndex: "var(--z-shutter)" }}
      />
      <div
        ref={fadeRef}
        aria-hidden
        className="pointer-events-none invisible fixed inset-0 bg-bg opacity-0"
        style={{ zIndex: "var(--z-shutter)" }}
      />
    </>
  );
}
