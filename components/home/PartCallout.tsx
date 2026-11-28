"use client";

import { useEffect, useRef } from "react";
import { useUI } from "@/lib/scroll/state";
import { calloutAnchor } from "@/components/scene/anchor";
import { PART_BY_ID, type PartId } from "@/components/scene/camera/layout";

/**
 * Callout for the hovered camera part: a card in the lower right with a
 * dashed leader line back to the part, redrawn every frame from the
 * screen position the scene publishes.
 */
export function PartCallout() {
  const hovered = useUI((s) => s.hoveredPart) as PartId | null;
  const card = useRef<HTMLDivElement>(null);
  const line = useRef<SVGLineElement>(null);
  const dot = useRef<SVGCircleElement>(null);
  const svg = useRef<SVGSVGElement>(null);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const visible = calloutAnchor.visible && !!hovered;
      if (svg.current) svg.current.style.opacity = visible ? "1" : "0";
      if (visible && card.current && line.current && dot.current) {
        const r = card.current.getBoundingClientRect();
        line.current.setAttribute("x1", String(calloutAnchor.x));
        line.current.setAttribute("y1", String(calloutAnchor.y));
        line.current.setAttribute("x2", String(r.left - 6));
        line.current.setAttribute("y2", String(r.top + 8));
        dot.current.setAttribute("cx", String(calloutAnchor.x));
        dot.current.setAttribute("cy", String(calloutAnchor.y));
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [hovered]);

  const part = hovered ? PART_BY_ID[hovered] : null;

  return (
    <>
      <svg ref={svg} aria-hidden className="pointer-events-none fixed inset-0 h-full w-full transition-opacity duration-200" style={{ zIndex: "var(--z-hud)", opacity: 0 }}>
        <line ref={line} stroke="#ff4a2e" strokeWidth={1} strokeDasharray="3 4" />
        <circle ref={dot} r={3} fill="#ff4a2e" />
      </svg>
      <div
        ref={card}
        aria-live="polite"
        className={`pointer-events-none fixed bottom-[calc(var(--frame)+64px)] right-[calc(var(--frame)+24px)] w-[min(78vw,330px)] transition-all duration-300 ${
          part ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
        }`}
        style={{ zIndex: "var(--z-hud)" }}
      >
        {part ? (
          <>
            <p className="t-label">{part.label}</p>
            <p className="t-body mt-2">{part.desc}</p>
          </>
        ) : null}
      </div>
    </>
  );
}
