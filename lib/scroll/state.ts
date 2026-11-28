import { create } from "zustand";

/**
 * Two kinds of shared state live here.
 *
 * `story` is a plain mutable object written by ScrollTriggers and pointer
 * listeners and read by the 3D scene inside useFrame. It changes every frame,
 * so it must never live in React state: a re-render per scroll tick would
 * stall the page.
 *
 * `useUI` is a zustand store for values that change rarely and that React
 * components render from: the menu, the hovered camera part, the shutter.
 */

export type SceneMode = "home" | "lab" | "page";

export const story = {
  /** Continuous chapter coordinate on the home page, see components/home/chapters.ts */
  target: 0,
  /** Damped copy of target, advanced by the scene each frame */
  value: 0,
  /** Normalized pointer, -1..1 on both axes */
  pointerX: 0,
  pointerY: 0,
  mode: "home" as SceneMode,
  /** Lab index 0..6 when mode === "lab" */
  labIndex: 0,
  /** 0 while the lab hero fills the viewport, 1 once it has scrolled away */
  labHeroOut: 0,
  /** The footer physics pile is on screen; the main scene steps aside */
  footerVisible: false,
};

export type ShutterPhase = "idle" | "closing" | "closed" | "opening";

type UIState = {
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  hoveredPart: string | null;
  setHoveredPart: (id: string | null) => void;
  shutter: ShutterPhase;
  setShutter: (phase: ShutterPhase) => void;
  booted: boolean;
  setBooted: () => void;
  sceneReady: boolean;
  setSceneReady: () => void;
};

export const useUI = create<UIState>((set) => ({
  menuOpen: false,
  setMenuOpen: (menuOpen) => set({ menuOpen }),
  hoveredPart: null,
  setHoveredPart: (hoveredPart) => set({ hoveredPart }),
  shutter: "idle",
  setShutter: (shutter) => set({ shutter }),
  booted: false,
  setBooted: () => set({ booted: true }),
  sceneReady: false,
  setSceneReady: () => set({ sceneReady: true }),
}));
