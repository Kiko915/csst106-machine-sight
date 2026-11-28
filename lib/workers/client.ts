"use client";

import * as Comlink from "comlink";
import type { CvWorkerApi } from "./cv.worker";

let worker: Worker | null = null;
let api: Comlink.Remote<CvWorkerApi> | null = null;

/** One shared CV worker for the whole app, created on first use. */
export function getCvWorker() {
  if (!api) {
    worker = new Worker(new URL("./cv.worker.ts", import.meta.url), { type: "module" });
    api = Comlink.wrap<CvWorkerApi>(worker);
  }
  return api;
}

export { Comlink };
