import type { LabProcessor } from "@/lib/labs/types";

/**
 * Processor id to lazy loader. Each lab's processor is imported only when
 * first used, so heavy dependencies (OpenCV.js, ONNX Runtime, the face
 * dataset) never load on pages that do not need them.
 */
export const PROCESSORS: Record<string, () => Promise<LabProcessor>> = {
  preview: () => import("@/lib/labs/processors/preview").then((m) => m.default),
  images: () => import("@/lib/labs/processors/images").then((m) => m.default),
  edges: () => import("@/lib/labs/processors/edges").then((m) => m.default),
  histogram: () => import("@/lib/labs/processors/histogram").then((m) => m.default),
  surf: () => import("@/lib/labs/processors/surf").then((m) => m.default),
  eigenfaces: () => import("@/lib/labs/processors/eigenfaces").then((m) => m.default),
  yolo: () => import("@/lib/labs/processors/yolo").then((m) => m.default),
  segmentation: () => import("@/lib/labs/processors/segmentation").then((m) => m.default),
};
