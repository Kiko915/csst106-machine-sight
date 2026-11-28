"use client";

import { scrollToTarget } from "@/lib/scroll/lenis";

/** Button that smooth-scrolls to an element on the same page. */
export function ScrollButton({ target, children, className = "", tag }: { target: string; children: React.ReactNode; className?: string; tag?: string }) {
  return (
    <button type="button" onClick={() => scrollToTarget(target)} className={`detect cursor-pointer ${className}`}>
      {tag ? (
        <span className="detect-box" aria-hidden>
          <i />
          <i />
          <i />
          <i />
          <span className="detect-tag">{tag}</span>
        </span>
      ) : null}
      {children}
    </button>
  );
}
