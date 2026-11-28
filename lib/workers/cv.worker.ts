/// <reference lib="webworker" />
import * as Comlink from "comlink";
import { PROCESSORS } from "./processors";
import type { LabRunResult, Params } from "@/lib/labs/types";

/**
 * The computer vision worker. All lab processing runs here so the page, the
 * 3D scene and live video stay smooth while pixels are crunched.
 */
const assets = new Map<string, ArrayBuffer>();

const api = {
  async run(moduleId: string, input: ImageData, params: Params): Promise<LabRunResult & { timeMs: number }> {
    const load = PROCESSORS[moduleId];
    if (!load) throw new Error(`Unknown lab module "${moduleId}"`);
    const processor = await load();
    const t0 = performance.now();
    const result = await processor(input, params, { assets });
    const timeMs = performance.now() - t0;
    return Comlink.transfer(
      { ...result, timeMs },
      result.outputs.map((o) => o.image.data.buffer as ArrayBuffer),
    );
  },

  /** Store (or clear) a user-supplied file, such as a custom model. */
  setAsset(key: string, buffer: ArrayBuffer | null) {
    if (buffer) assets.set(key, buffer);
    else assets.delete(key);
  },
};

export type CvWorkerApi = typeof api;

Comlink.expose(api);
