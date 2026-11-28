import type { Metadata, Viewport } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { site } from "@/lib/site";
import { SmoothScroll } from "@/components/SmoothScroll";
import { SceneCanvas } from "@/components/scene/SceneCanvas";
import { Hud } from "@/components/hud/Hud";
import { LabsMenu } from "@/components/hud/LabsMenu";
import { Preloader } from "@/components/hud/Preloader";
import { IrisShutter } from "@/components/transition/IrisShutter";
import { SiteChrome } from "@/components/SiteChrome";

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

const sans = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${site.name} | ${site.course} Computer Vision Laboratory`,
    template: `%s | ${site.name}`,
  },
  description: site.description,
};

export const viewport: Viewport = {
  themeColor: "#121111",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${mono.variable} ${sans.variable}`}>
      <body suppressHydrationWarning>
        <SiteChrome>
          <SmoothScroll />
          <SceneCanvas />
        </SiteChrome>
        <main className="relative" style={{ zIndex: "var(--z-content)" }}>
          {children}
        </main>
        <SiteChrome>
          <Hud />
          <LabsMenu />
          <IrisShutter />
          <Preloader />
        </SiteChrome>
      </body>
    </html>
  );
}
