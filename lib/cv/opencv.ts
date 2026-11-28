/**
 * Lazy OpenCV.js loader for the CV worker. The 10 MB WebAssembly build is
 * only fetched by labs that need it (ORB, watershed, contours).
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type CV = any;

let ready: Promise<CV> | null = null;

export function getCv(): Promise<CV> {
  if (!ready) {
    ready = import("./opencv-entry").then(async ({ opencv }) => {
      const raw = opencv.value as CV;
      // A Promise of the runtime, or the runtime itself once initialized
      const cv: CV = raw && typeof raw.then === "function" ? await raw : raw;
      if (!cv.Mat) {
        await new Promise<void>((resolve) => {
          const prev = cv.onRuntimeInitialized;
          cv.onRuntimeInitialized = () => {
            prev?.();
            resolve();
          };
        });
      }
      return cv;
    });
    ready.catch(() => {
      ready = null;
    });
  }
  return ready;
}
