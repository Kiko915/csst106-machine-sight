/**
 * ONNX Runtime Web loader for the CV worker. Tries WebGPU first and falls
 * back to WebAssembly. Runtime files are served from /ort (copied from
 * node_modules by scripts/copy-ort.mjs).
 */
import type * as OrtType from "onnxruntime-web";

type Ort = typeof OrtType;
let ortPromise: Promise<Ort> | null = null;

export function getOrt(): Promise<Ort> {
  if (!ortPromise) {
    ortPromise = import("onnxruntime-web/webgpu").then((m) => {
      const ort = ((m as unknown as { default?: Ort }).default ?? m) as Ort;
      ort.env.wasm.wasmPaths = "/ort/";
      ort.env.wasm.numThreads = 1;
      return ort;
    });
  }
  return ortPromise;
}

export type Session = { session: OrtType.InferenceSession; provider: string };

/** True only when a WebGPU adapter can actually be obtained. */
async function hasWebGpu() {
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    return Boolean(gpu && (await gpu.requestAdapter()));
  } catch {
    return false;
  }
}

const sessions = new Map<string, Promise<Session>>();

/** Create (and cache) a session from a URL or an uploaded model buffer. */
export function getSession(key: string, source: string | ArrayBuffer): Promise<Session> {
  let s = sessions.get(key);
  if (!s) {
    s = (async () => {
      const ort = await getOrt();
      const model = typeof source === "string" ? new Uint8Array(await (await fetch(source)).arrayBuffer()) : new Uint8Array(source);
      let gpuError = "";
      if (await hasWebGpu()) {
        try {
          const session = await ort.InferenceSession.create(model, { executionProviders: ["webgpu"] });
          return { session, provider: "WebGPU" };
        } catch (e) {
          gpuError = e instanceof Error ? e.message : String(e);
        }
      }
      try {
        const session = await ort.InferenceSession.create(model, { executionProviders: ["wasm"] });
        return { session, provider: "WebAssembly" };
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        throw new Error(gpuError ? `WebGPU failed (${gpuError}); WebAssembly failed (${msg})` : msg);
      }
    })();
    s.catch(() => sessions.delete(key));
    sessions.set(key, s);
  }
  return s;
}

export function dropSession(key: string) {
  sessions.delete(key);
}
