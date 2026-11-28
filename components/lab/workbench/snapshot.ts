import type { LabMeta } from "@/lib/labs/meta";
import { pad2 } from "@/lib/labs/meta";
import type { Params } from "@/lib/labs/types";

type Meta = {
  lab: LabMeta;
  moduleTitle: string;
  outputLabel: string;
  params: Params;
  sourceLabel: string;
};

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const paramText = (params: Params) =>
  Object.entries(params)
    .map(([k, v]) => `${k} ${typeof v === "number" ? +v.toFixed(2) : v}`)
    .join(", ");

const fileBase = (m: Meta) =>
  [`lab${pad2(m.lab.number)}`, slug(m.outputLabel), ...Object.entries(m.params).map(([k, v]) => `${k}-${typeof v === "number" ? +v.toFixed(2) : v}`)]
    .join("_")
    .slice(0, 120);

function download(canvas: HTMLCanvasElement, name: string) {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "image/png");
}

/** The current output at full resolution. */
export function saveOutput(output: HTMLCanvasElement | null, meta: Meta) {
  if (!output) return;
  download(output, fileBase(meta));
}

/**
 * Input and output side by side with a caption strip naming the lab, the
 * module, the source and every parameter value. Ready to paste into the
 * printed report.
 */
export function saveComparison(input: HTMLCanvasElement | null, output: HTMLCanvasElement | null, meta: Meta) {
  if (!input || !output) return;
  const w = input.width;
  const h = input.height;
  const gap = Math.round(w * 0.02);
  const pad = Math.round(w * 0.03);
  const caption = Math.max(64, Math.round(h * 0.14));
  const c = document.createElement("canvas");
  c.width = w * 2 + gap + pad * 2;
  c.height = h + pad * 2 + caption;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#121111";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(input, pad, pad, w, h);
  ctx.drawImage(output, pad + w + gap, pad, w, h);

  const fs = Math.max(12, Math.round(caption * 0.22));
  ctx.textBaseline = "top";
  ctx.font = `600 ${fs}px Geist, system-ui, sans-serif`;
  ctx.fillStyle = "#ff4a2e";
  ctx.fillText(`Lab ${pad2(meta.lab.number)}  ${meta.lab.title}`, pad, pad + h + caption * 0.18);
  ctx.font = `${Math.round(fs * 0.85)}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.fillStyle = "#c8c8c8";
  ctx.fillText(`Left: input (${meta.sourceLabel}).  Right: ${meta.outputLabel}, ${meta.moduleTitle}.`, pad, pad + h + caption * 0.46);
  ctx.fillStyle = "#969696";
  ctx.fillText(paramText(meta.params), pad, pad + h + caption * 0.7);
  download(c, `${fileBase(meta)}_figure`);
}
