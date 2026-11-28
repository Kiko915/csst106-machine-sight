import { paintStreetScene } from "./scene";

/**
 * Built-in sample images, all generated in code so the workbench works
 * offline and needs no downloads. Each targets something the labs measure:
 * real-looking color content, low light (histograms), hard geometric edges
 * (edge detection) and a calibration pattern (features and geometry).
 *
 * Drop your own photos into the workbench with Upload; they are processed
 * locally and never leave the browser.
 */

export type Sample = {
  id: string;
  label: string;
  caption: string;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
};

const W = 800;
const H = 600;

export const SAMPLES: Sample[] = [
  {
    id: "street",
    label: "Street at dusk",
    caption: "Color scene with people, a car and a traffic light.",
    draw: (ctx, w, h) => paintStreetScene(ctx, w, h),
  },
  {
    id: "street-dark",
    label: "Underexposed",
    caption: "Same scene, crushed toward black. Histogram bunched low.",
    draw: (ctx, w, h) => {
      paintStreetScene(ctx, w, h);
      const img = ctx.getImageData(0, 0, w, h);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        d[i] = 255 * Math.pow(d[i] / 255, 1.5) * 0.4;
        d[i + 1] = 255 * Math.pow(d[i + 1] / 255, 1.5) * 0.4;
        d[i + 2] = 255 * Math.pow(d[i + 2] / 255, 1.5) * 0.4;
      }
      ctx.putImageData(img, 0, 0);
    },
  },
  {
    id: "shapes",
    label: "Shapes",
    caption: "Hard edges at many angles, a gradient and a curve.",
    draw: (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, "#1b1b1f");
      g.addColorStop(1, "#8d8d96");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#e8e4da";
      ctx.beginPath();
      ctx.arc(w * 0.28, h * 0.38, h * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#c2352b";
      ctx.fillRect(w * 0.55, h * 0.18, w * 0.26, h * 0.3);
      ctx.fillStyle = "#2d7391";
      ctx.beginPath();
      ctx.moveTo(w * 0.18, h * 0.88);
      ctx.lineTo(w * 0.42, h * 0.56);
      ctx.lineTo(w * 0.6, h * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.translate(w * 0.78, h * 0.72);
      ctx.rotate(0.5);
      ctx.fillStyle = "#e3b23c";
      ctx.fillRect(-w * 0.08, -h * 0.08, w * 0.16, h * 0.16);
      ctx.restore();
    },
  },
  {
    id: "checker",
    label: "Calibration board",
    caption: "Checkerboard viewed at an angle, rich in corners.",
    draw: (ctx, w, h) => {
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
    },
  },
];

export function renderSample(sample: Sample, w = W, h = H): ImageData {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  sample.draw(ctx, w, h);
  return ctx.getImageData(0, 0, w, h);
}

/** Longest edge for decoded uploads; keeps hand-written kernels interactive. */
export const MAX_EDGE = 960;

export async function decodeImageFile(file: File): Promise<ImageData> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return ctx.getImageData(0, 0, w, h);
}
