import { create } from "zustand";

type TransitionState = {
  pendingHref: string | null;
  label: string | null;
  start: (href: string, label?: string | null) => void;
  clear: () => void;
};

/** Holds the navigation the iris shutter is about to perform. */
export const useTransitionStore = create<TransitionState>((set) => ({
  pendingHref: null,
  label: null,
  start: (pendingHref, label = null) => set({ pendingHref, label }),
  clear: () => set({ pendingHref: null, label: null }),
}));
