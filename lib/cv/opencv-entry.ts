// OpenCV.js exports a Promise from CommonJS. Importing it dynamically makes
// the module namespace itself thenable, which breaks `await import()`, so it
// is imported statically here and handed over inside a plain object.
import cvModule from "@techstark/opencv-js";

export const opencv = { value: cvModule as unknown };
