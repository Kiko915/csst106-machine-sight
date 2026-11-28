import { LABS, pad2 } from "@/lib/labs/meta";

/**
 * The home page story, in order. Each section's index is its chapter
 * coordinate: while section i scrolls past, story.target runs from i to i+1.
 * The 3D director (components/scene/director.ts) keys every camera move and
 * Pixel Field morph off these coordinates.
 */
export const HOME_SECTIONS = [
  { id: "hero", vh: 100 },
  { id: "anatomy", vh: 520 },
  { id: "photons", vh: 280 },
  ...LABS.map((lab) => ({ id: `lab-${pad2(lab.number)}`, vh: 260 })),
  { id: "index", vh: 0 },
] as const;

export const CH = {
  hero: 0,
  anatomy: 1,
  photons: 2,
  firstLab: 3,
  index: 3 + LABS.length,
} as const;
