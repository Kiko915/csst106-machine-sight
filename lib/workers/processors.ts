import type { LabProcessor } from "@/lib/labs/types";

/**
 * Processor id to lazy loader. Each lab's processor is imported only when
 * first used, so heavy dependencies (OpenCV.js, ONNX Runtime) never load on
 * pages that do not need them.
 */
export const PROCESSORS: Record<string, () => Promise<LabProcessor>> = {
  preview: () => import("@/lib/labs/processors/preview").then((m) => m.default),
};
