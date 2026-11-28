import type { LabModuleDef } from "../types";

/**
 * Shared preview module: shows the input, its grayscale and one channel.
 * Every lab uses it until that lab's own module is implemented, so the
 * workbench (inputs, worker, viewer, snapshots) can be checked end to end.
 */
export const PREVIEW_MODULE: LabModuleDef = {
  id: "preview",
  title: "Input preview",
  description:
    "Placeholder module. It proves the input, worker and viewer pipeline; this lab's own processing module plugs in here.",
  placeholder: true,
  params: [
    {
      kind: "select",
      key: "channel",
      label: "Channel",
      default: "gray",
      options: [
        { value: "gray", label: "Gray" },
        { value: "r", label: "R" },
        { value: "g", label: "G" },
        { value: "b", label: "B" },
      ],
    },
    { kind: "slider", key: "gain", label: "Gain", min: 0.25, max: 3, step: 0.05, default: 1, unit: "×" },
    { kind: "toggle", key: "invert", label: "Invert", default: false },
  ],
};

/**
 * Lab slug to module definition. Add a lab's module here when it is
 * implemented; unlisted labs fall back to the preview module.
 */
const LAB_MODULES: Partial<Record<string, LabModuleDef>> = {};

export function moduleForLab(slug: string): LabModuleDef {
  return LAB_MODULES[slug] ?? PREVIEW_MODULE;
}
