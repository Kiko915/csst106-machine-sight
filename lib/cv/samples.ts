import { PHOTOS, loadImageElement, resample, type PhotoCredit } from "./photos";

/**
 * Workbench sample images: real photographs (lib/cv/photos.ts), plus one
 * rendered calibration board, since a printed checkerboard is exactly what
 * camera calibration uses.
 *
 * Uploads are decoded locally and never leave the browser.
 */

export type Sample = {
  id: string;
  label: string;
  caption: string;
  /** Photo path, for real images */
  src?: string;
  credit?: PhotoCredit;
  /** Canvas painter, for rendered images */
  draw?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
};

const drawCalibrationBoard = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
  ctx.fillStyle = "#8a8a8a";
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.transform(1, 0.12, -0.28, 0.9, 0, 0);
  const cols = 9;
  const rows = 6;
  const s = Math.min(w, h) / 8;
  ctx.fillStyle = "#f2f2ee";
  ctx.fillRect((-cols / 2) * s - s * 0.4, (-rows / 2) * s - s * 0.4, cols * s + s * 0.8, rows * s + s * 0.8);
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      if ((x + y) % 2 === 0) {
        ctx.fillStyle = "#151515";
        ctx.fillRect((x - cols / 2) * s, (y - rows / 2) * s, s, s);
      }
    }
  ctx.restore();
};

export const SAMPLES: Sample[] = [
  ...PHOTOS.map((p) => ({ id: p.id, label: p.label, caption: p.caption, src: p.src, credit: p.credit })),
  {
    id: "checker",
    label: "Calibration board",
    caption: "Rendered checkerboard viewed at an angle, rich in corners.",
    draw: drawCalibrationBoard,
  },
];

/** Longest edge for decoded images; keeps hand-written kernels interactive. */
export const MAX_EDGE = 960;

/** Decode a sample to ImageData, scaled so its longest edge is at most maxEdge. */
export async function loadSample(sample: Sample, maxEdge = MAX_EDGE): Promise<ImageData> {
  if (sample.src) {
    const img = await loadImageElement(sample.src);
    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
    return resample(img, Math.round(img.width * scale), Math.round(img.height * scale));
  }
  const w = 800;
  const h = 600;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  sample.draw?.(ctx, w, h);
  return ctx.getImageData(0, 0, w, h);
}

/** Paint a rendered sample into an existing canvas (for thumbnails). */
export function paintSample(sample: Sample, canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (ctx && sample.draw) sample.draw(ctx, canvas.width, canvas.height);
}

export async function decodeImageFile(file: File): Promise<ImageData> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const data = resample(bitmap, Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)));
  bitmap.close();
  return data;
}
