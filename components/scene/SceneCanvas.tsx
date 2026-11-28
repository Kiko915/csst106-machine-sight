"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { story } from "@/lib/scroll/state";
import { LABS } from "@/lib/labs/meta";

const SceneRoot = dynamic(() => import("./SceneRoot"), { ssr: false });

/**
 * The single fixed WebGL layer behind every page. It stays mounted across
 * navigations; the route only changes which scene mode the director runs.
 */
export function SceneCanvas() {
  const pathname = usePathname();

  useEffect(() => {
    const match = pathname.match(/^\/labs\/([^/]+)/);
    if (pathname === "/") {
      story.mode = "home";
    } else if (match) {
      const index = LABS.findIndex((l) => l.slug === match[1]);
      story.mode = index >= 0 ? "lab" : "page";
      story.labIndex = Math.max(0, index);
      story.labHeroOut = 0;
    } else {
      story.mode = "page";
    }
  }, [pathname]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0" style={{ zIndex: "var(--z-canvas)" }}>
      <SceneRoot />
      <div id="scene-labels" className="absolute inset-0 overflow-hidden" />
    </div>
  );
}
