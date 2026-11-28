"use client";

import { usePathname } from "next/navigation";

/**
 * The site's persistent chrome (3D scene, smooth scrolling, HUD, menus,
 * transitions, preloader). The printable report at /report renders without
 * it, as a plain document.
 */
export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith("/report")) return null;
  return <>{children}</>;
}
