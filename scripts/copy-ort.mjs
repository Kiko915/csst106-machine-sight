// Copy ONNX Runtime Web's WebAssembly runtime into public/ort so the
// browser can load it from this site (run before dev and build). The WebGPU
// bundle (onnxruntime-web/webgpu) only loads the asyncify build.
import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";

const src = join("node_modules", "onnxruntime-web", "dist");
const dest = join("public", "ort");
if (!existsSync(src)) process.exit(0);
mkdirSync(dest, { recursive: true });
const files = readdirSync(src).filter((f) => /^ort-wasm-simd-threaded\.asyncify\.(mjs|wasm)$/.test(f));
for (const f of files) cpSync(join(src, f), join(dest, f));
console.log(`copied ${files.length} ONNX Runtime files to ${dest}`);
