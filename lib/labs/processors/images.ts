import type { LabProcessor } from "../types";
import { cloneImage, crop, grayToImage, resize, rotate90, toGray } from "@/lib/cv/ops";
import { ACCENT, annotate, figure } from "@/lib/cv/draw";

const COLORS: Record<string, [number, number, number]> = {
  red: [255, 0, 0],
  green: [0, 255, 0],
  blue: [0, 0, 255],
  white: [255, 255, 255],
  black: [0, 0, 0],
};

/**
 * Lab 1: image representation and manipulation, following the lab sheet:
 * shape and BGR order, grayscale, reading and changing a pixel, cropping a
 * region of interest, resizing and rotating by 90 degrees.
 */
const images: LabProcessor = (input, params) => {
  const { width: w, height: h } = input;
  const px = Math.min(w - 1, Math.round((Number(params.px) / 100) * (w - 1)));
  const py = Math.min(h - 1, Math.round((Number(params.py) / 100) * (h - 1)));
  const i = (py * w + px) * 4;
  const [r, g, b] = [input.data[i], input.data[i + 1], input.data[i + 2]];
  const grayValue = Math.round(0.299 * r + 0.587 * g + 0.114 * b);

  // Grayscale and channel split (OpenCV order: B, G, R)
  const gray = grayToImage(toGray(input));
  const channel = (c: 0 | 1 | 2) => {
    const out = new ImageData(w, h);
    for (let p = 0; p < w * h; p++) {
      const v = input.data[p * 4 + c];
      out.data[p * 4] = out.data[p * 4 + 1] = out.data[p * 4 + 2] = v;
      out.data[p * 4 + 3] = 255;
    }
    return out;
  };
  const channels = figure(
    [
      { title: "B channel (index 0)", image: channel(2) },
      { title: "G channel (index 1)", image: channel(1) },
      { title: "R channel (index 2)", image: channel(0) },
    ],
    { panelWidth: 400, title: "OpenCV stores color as B, G, R" },
  );

  // Change a pixel: recolor a square patch centered on the chosen pixel
  const patch = Math.max(1, Math.round(Number(params.patch)));
  const rgb = COLORS[String(params.color)] ?? COLORS.red;
  const changed = cloneImage(input);
  const half = Math.floor(patch / 2);
  for (let y = py - half; y < py - half + patch; y++)
    for (let x = px - half; x < px - half + patch; x++) {
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const o = (y * w + x) * 4;
      changed.data[o] = rgb[0];
      changed.data[o + 1] = rgb[1];
      changed.data[o + 2] = rgb[2];
    }

  // Zoomed view around the pixel so individual pixels are visible
  const zr = 12;
  const zoomSrc = crop(changed, px - zr, py - zr, zr * 2 + 1, zr * 2 + 1);
  const zoom = annotate(resize(zoomSrc, zoomSrc.width * 14, zoomSrc.height * 14, "nearest"), (ctx) => {
    ctx.strokeStyle = "rgba(0,0,0,0.25)";
    for (let k = 0; k <= zoomSrc.width; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 14 + 0.5, 0);
      ctx.lineTo(k * 14 + 0.5, zoomSrc.height * 14);
      ctx.stroke();
    }
    for (let k = 0; k <= zoomSrc.height; k++) {
      ctx.beginPath();
      ctx.moveTo(0, k * 14 + 0.5);
      ctx.lineTo(zoomSrc.width * 14, k * 14 + 0.5);
      ctx.stroke();
    }
  });

  // Crop a region of interest
  const cx = (Number(params.cropX) / 100) * w;
  const cy = (Number(params.cropY) / 100) * h;
  const cw = (Number(params.cropW) / 100) * w;
  const ch = (Number(params.cropH) / 100) * h;
  const roi = crop(input, cx, cy, cw, ch);

  // Resize and rotate
  const scale = Number(params.scale);
  const resized = resize(input, w * scale, h * scale, params.interp === "nearest" ? "nearest" : "bilinear");
  const turn = (String(params.rotate) as "cw" | "ccw" | "180") || "cw";
  const rotated = rotate90(input, turn);

  const marked = annotate(input, (ctx) => {
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 2;
    ctx.strokeRect(cx, cy, roi.width, roi.height);
    ctx.beginPath();
    ctx.arc(px, py, 10, 0, Math.PI * 2);
    ctx.moveTo(px - 18, py);
    ctx.lineTo(px + 18, py);
    ctx.moveTo(px, py - 18);
    ctx.lineTo(px, py + 18);
    ctx.stroke();
  });

  const turnLabel = turn === "cw" ? "90° clockwise" : turn === "ccw" ? "90° counterclockwise" : "180°";
  const summary = figure(
    [
      { title: "Original (color)", image: input, caption: `shape (${h}, ${w}, 3), uint8` },
      { title: "Grayscale", image: gray, caption: `shape (${h}, ${w}), uint8` },
      { title: `Pixel (${px}, ${py}) set to ${String(params.color)}`, image: changed, caption: `${patch} x ${patch} patch` },
      { title: "Cropped ROI", image: roi, caption: `${roi.width} x ${roi.height}` },
      { title: `Resized x${scale}`, image: resized, caption: `${resized.width} x ${resized.height}, ${params.interp}` },
      { title: `Rotated ${turnLabel}`, image: rotated, caption: `${rotated.width} x ${rotated.height}` },
    ],
    { cols: 3, panelWidth: 420, title: "Lab 1: original, grayscale and manipulated images" },
  );

  return {
    outputs: [
      { label: "Report figure", image: summary },
      { label: "Pixel and ROI", image: marked },
      { label: "Grayscale", image: gray },
      { label: "BGR channels", image: channels },
      { label: "Pixel changed", image: changed },
      { label: "Pixel zoom", image: zoom },
      { label: "Cropped ROI", image: roi },
      { label: "Resized", image: resized },
      { label: "Rotated", image: rotated },
    ],
    metrics: {
      "Shape (h, w, c)": `(${h}, ${w}, 3)`,
      "Data type": "uint8",
      "Memory": `${((w * h * 3) / 1024).toFixed(0)} KB`,
      "Pixel (x, y)": `(${px}, ${py})`,
      "B, G, R at pixel": `${b}, ${g}, ${r}`,
      "Gray at pixel": grayValue,
      "ROI size": `${roi.width} x ${roi.height}`,
      "Resized size": `${resized.width} x ${resized.height}`,
      "Rotated size": `${rotated.width} x ${rotated.height}`,
    },
  };
};

export default images;
