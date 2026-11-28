"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps, MouseEvent } from "react";
import { useTransitionStore } from "./store";
import { useUI } from "@/lib/scroll/state";

/** Stable pseudo-confidence for the detection tag, 0.90 to 0.99. */
function confidence(text: string) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return (0.9 + (h % 10) / 100).toFixed(2);
}

type Props = ComponentProps<typeof Link> & {
  /** Class name shown in the YOLO-style hover tag. Omit for no hover box. */
  tag?: string;
  /** Text shown in the center of the closed shutter */
  transitionLabel?: string;
};

/**
 * A Link that closes the iris shutter before navigating. Modified clicks
 * (new tab, etc.) and same-page links fall through to normal behavior.
 */
export function TransitionLink({ href, tag, transitionLabel, onClick, children, className = "", ...rest }: Props) {
  const pathname = usePathname();
  const start = useTransitionStore((s) => s.start);
  const setMenuOpen = useUI((s) => s.setMenuOpen);
  const target = typeof href === "string" ? href : href.pathname ?? "/";

  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (target.startsWith("#") || target === pathname) {
      setMenuOpen(false);
      return;
    }
    e.preventDefault();
    start(target, transitionLabel ?? null);
  };

  return (
    <Link href={href} onClick={handle} className={tag ? `detect ${className}` : className} {...rest}>
      {tag ? (
        <span className="detect-box" aria-hidden>
          <i />
          <i />
          <i />
          <i />
          <span className="detect-tag">
            {tag} {confidence(tag + target)}
          </span>
        </span>
      ) : null}
      {children}
    </Link>
  );
}
