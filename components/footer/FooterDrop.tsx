"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { story } from "@/lib/scroll/state";
import { useReducedMotion } from "@/lib/useReducedMotion";

const DropScene = dynamic(() => import("./DropScene"), { ssr: false });

/**
 * The footer's physics pile. The WebGL scene loads only when the footer gets
 * close, the cascade starts when it scrolls into view, and rendering stops
 * whenever it is off screen. Moving the pointer through the pile shoves it;
 * clicking drops another object.
 */
export function FooterDrop() {
  const host = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [active, setActive] = useState(false);
  const [compact, setCompact] = useState(false);
  const reduced = useReducedMotion();
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const queue = useRef<number[]>([]);

  useEffect(() => {
    const el = host.current;
    const footer = el?.parentElement;
    if (!el || !footer) return;

    const near = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setCompact(window.innerWidth < 768);
          setMounted(true);
        }
      },
      { rootMargin: "600px 0px" },
    );
    const onScreen = new IntersectionObserver(
      ([e]) => {
        setVisible(e.isIntersecting);
        story.footerVisible = e.isIntersecting;
        if (e.isIntersecting && e.intersectionRatio > 0.3) setActive(true);
      },
      { threshold: [0, 0.3, 0.6] },
    );
    near.observe(el);
    onScreen.observe(el);

    const toLocal = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: ((e.clientY - r.top) / r.height) * 2 - 1 };
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "mouse") pointer.current = toLocal(e);
    };
    const onLeave = () => (pointer.current = null);
    const onClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("a, button, input, select, textarea")) return;
      const r = el.getBoundingClientRect();
      queue.current.push(((e.clientX - r.left) / r.width) * 2 - 1);
    };
    footer.addEventListener("pointermove", onMove);
    footer.addEventListener("pointerleave", onLeave);
    footer.addEventListener("click", onClick);

    return () => {
      near.disconnect();
      onScreen.disconnect();
      story.footerVisible = false;
      footer.removeEventListener("pointermove", onMove);
      footer.removeEventListener("pointerleave", onLeave);
      footer.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <div ref={host} aria-hidden className="pointer-events-none absolute inset-0">
      {mounted ? (
        <DropScene active={active} visible={visible} reduced={reduced} compact={compact} pointer={pointer} queue={queue} />
      ) : null}
    </div>
  );
}
