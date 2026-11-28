import type { LabProcessor } from "../types";
import { adaptiveThreshold, gaussianBlur, grayToImage, otsu, overlayMask, regionGrow, threshold, toGray } from "@/lib/cv/ops";
import { getCv } from "@/lib/cv/opencv";
import { getOrt, getSession } from "@/lib/cv/ort";
import { figure, label as drawLabel, toCanvas, toImage } from "@/lib/cv/draw";

const VOC = [
  "background", "aeroplane", "bicycle", "bird", "boat", "bottle", "bus", "car", "cat", "chair", "cow",
  "dining table", "dog", "horse", "motorbike", "person", "potted plant", "sheep", "sofa", "train", "tv monitor",
];

/** The standard PASCAL VOC color map. */
function vocColor(c: number): [number, number, number] {
  let r = 0;
  let g = 0;
  let b = 0;
  let id = c;
  for (let j = 0; j < 8; j++) {
    r |= ((id >> 0) & 1) << (7 - j);
    g |= ((id >> 1) & 1) << (7 - j);
    b |= ((id >> 2) & 1) << (7 - j);
    id >>= 3;
  }
  return [r, g, b];
}

/** Distinct saturated colors for watershed regions (golden-angle hues). */
function regionColor(m: number): [number, number, number] {
  const hue = ((m * 137.508) % 360) / 60;
  const c = 0.85;
  const x = c * (1 - Math.abs((hue % 2) - 1));
  const [r, g, b] = hue < 1 ? [c, x, 0] : hue < 2 ? [x, c, 0] : hue < 3 ? [0, c, x] : hue < 4 ? [0, x, c] : hue < 5 ? [x, 0, c] : [c, 0, x];
  const lift = 0.15;
  return [(r + lift) * 255, (g + lift) * 255, (b + lift) * 255];
}

/**
 * DeepLabV3 (MobileNetV3-Large, torchvision) semantic segmentation. Like
 * torchvision's preset, the shorter side is resized to 520 with the aspect
 * ratio kept, then normalized with the ImageNet mean and std.
 */
async function deeplab(input: ImageData) {
  const ort = await getOrt();
  const { session, provider } = await getSession("deeplabv3", "/models/deeplabv3.onnx");
  const { width: w, height: h } = input;
  const r = 520 / Math.min(w, h);
  const W = Math.round(w * r);
  const H = Math.round(h * r);
  const c = new OffscreenCanvas(W, H);
  const ctx = c.getContext("2d")!;
  ctx.drawImage(toCanvas(input), 0, 0, W, H);
  const px = ctx.getImageData(0, 0, W, H).data;
  const mean = [0.485, 0.456, 0.406];
  const std = [0.229, 0.224, 0.225];
  const plane = W * H;
  const t = new Float32Array(3 * plane);
  for (let p = 0, i = 0; p < plane; p++, i += 4)
    for (let k = 0; k < 3; k++) t[k * plane + p] = (px[i + k] / 255 - mean[k]) / std[k];
  const t0 = performance.now();
  const out = (await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", t, [1, 3, H, W]) }))[session.outputNames[0]];
  const ms = performance.now() - t0;
  const o = out.data as Float32Array;
  const nc = (out.dims as number[])[1];
  const labels = new Uint8Array(plane);
  for (let p = 0; p < plane; p++) {
    let best = -Infinity;
    let cls = 0;
    for (let k = 0; k < nc; k++) {
      const v = o[k * plane + p];
      if (v > best) {
        best = v;
        cls = k;
      }
    }
    labels[p] = cls;
  }
  // Class shares at the model's resolution, labels mapped back to the input
  const counts = new Map<number, number>();
  for (const l of labels) counts.set(l, (counts.get(l) ?? 0) + 1);
  const full = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(H - 1, Math.floor((y / h) * H)) * W;
    for (let x = 0; x < w; x++) full[y * w + x] = labels[sy + Math.min(W - 1, Math.floor((x / w) * W))];
  }
  return { labels: full, counts, total: plane, ms, provider, size: `${W} x ${H}` };
}

/**
 * Lab 7: thresholding (Otsu, adaptive), region-based (region growing,
 * watershed), edge-based (Canny and closed contours) and semantic
 * segmentation (DeepLabV3).
 */
const segmentation: LabProcessor = async (input, params) => {
  const { width: w, height: h } = input;
  const dark = params.dark !== false;
  const gray = toGray(input);
  const blur = gaussianBlur(gray, 5);
  const panels: { title: string; image: ImageData; caption?: string }[] = [{ title: "Original", image: input }];
  const metrics: Record<string, string | number> = {};
  const outputs: { label: string; image: ImageData }[] = [];
  const pct = (n: number) => `${((n / (w * h)) * 100).toFixed(1)}%`;
  const count = (m: ArrayLike<number>) => {
    let n = 0;
    for (let i = 0; i < m.length; i++) if (m[i]) n++;
    return n;
  };

  // Thresholding
  const t = otsu(blur.d);
  const otsuMask = threshold(blur.d, t, dark);
  const otsuImg = grayToImage({ w, h, d: otsuMask });
  panels.push({ title: `Otsu threshold (T = ${t})`, image: otsuImg });
  outputs.push({ label: "Otsu", image: otsuImg });
  metrics["Otsu threshold"] = t;
  metrics["Otsu foreground"] = pct(count(otsuMask));

  const block = Math.round(Number(params.block)) | 1;
  const adaptive = adaptiveThreshold(gray, block, Number(params.C), params.adaptive === "mean" ? "mean" : "gaussian", dark);
  const adaptiveImg = grayToImage({ w, h, d: adaptive });
  panels.push({ title: `Adaptive (${params.adaptive}, block ${block}, C ${params.C})`, image: adaptiveImg });
  outputs.push({ label: "Adaptive threshold", image: adaptiveImg });

  // Region growing from a seed
  const sx = (Number(params.seedX) / 100) * (w - 1);
  const sy = (Number(params.seedY) / 100) * (h - 1);
  const grown = regionGrow(blur, sx, sy, Number(params.tol));
  const grownImg = toImage(
    (() => {
      const c = toCanvas(overlayMask(input, grown.mask, [255, 74, 46], 0.55));
      const g = c.getContext("2d")!;
      g.strokeStyle = "#ffffff";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(sx, sy, 7, 0, Math.PI * 2);
      g.stroke();
      return c;
    })(),
  );
  panels.push({ title: `Region growing (tolerance ${params.tol})`, image: grownImg });
  outputs.push({ label: "Region growing", image: grownImg });
  metrics["Region size"] = `${grown.pixels} px (${pct(grown.pixels)})`;

  // Watershed and edge-based contours with OpenCV.js
  const cv = await getCv();
  const src = cv.matFromImageData(input);
  const rgb = new cv.Mat();
  cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB);
  const g8 = cv.matFromArray(h, w, cv.CV_8UC1, Array.from(blur.d));
  const bin = new cv.Mat();
  cv.threshold(g8, bin, 0, 255, (dark ? cv.THRESH_BINARY_INV : cv.THRESH_BINARY) + cv.THRESH_OTSU);
  const kernel = cv.Mat.ones(3, 3, cv.CV_8U);
  const opening = new cv.Mat();
  cv.morphologyEx(bin, opening, cv.MORPH_OPEN, kernel, new cv.Point(-1, -1), 2);
  const sureBg = new cv.Mat();
  cv.dilate(opening, sureBg, kernel, new cv.Point(-1, -1), 3);
  const dist = new cv.Mat();
  cv.distanceTransform(opening, dist, cv.DIST_L2, 5);
  // Sure foreground: pixels near a local peak of the distance transform.
  // Comparing with the local maximum (not the global one) gives touching
  // objects of different sizes a marker each.
  const blobs = new cv.Mat();
  const nBlobs = cv.connectedComponents(opening, blobs);
  const area = new Int32Array(nBlobs);
  const bl = blobs.data32S;
  for (let i = 0; i < w * h; i++) area[bl[i]]++;
  const win = Math.max(15, Math.round(Math.min(w, h) / 12)) | 1;
  const se = cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(win, win));
  const localMax = new cv.Mat();
  cv.dilate(dist, localMax, se);
  const dd = dist.data32F;
  const lm = localMax.data32F;
  // Blobs smaller than this (printed text, specks) get no marker of their own
  const minBlob = (w * h) / 1500;
  const sureFg = cv.Mat.zeros(h, w, cv.CV_8UC1);
  const fgFrac = Number(params.fg);
  for (let i = 0; i < w * h; i++) {
    const b = bl[i];
    if (b > 0 && area[b] >= minBlob && dd[i] >= 3 && dd[i] >= fgFrac * lm[i]) sureFg.data[i] = 255;
  }
  const unknown = new cv.Mat();
  cv.subtract(sureBg, sureFg, unknown);
  const markers = new cv.Mat();
  const nLabels = cv.connectedComponents(sureFg, markers);
  for (let i = 0; i < markers.rows * markers.cols; i++) {
    markers.data32S[i] += 1;
    if (unknown.data[i] === 255) markers.data32S[i] = 0;
  }
  cv.watershed(rgb, markers);
  const ws = new ImageData(new Uint8ClampedArray(input.data), w, h);
  for (let i = 0; i < w * h; i++) {
    const m = markers.data32S[i];
    if (m === -1) {
      ws.data[i * 4] = 255;
      ws.data[i * 4 + 1] = 74;
      ws.data[i * 4 + 2] = 46;
    } else if (m > 1) {
      const [r, gg, b] = regionColor(m);
      ws.data[i * 4] = ws.data[i * 4] * 0.4 + r * 0.6;
      ws.data[i * 4 + 1] = ws.data[i * 4 + 1] * 0.4 + gg * 0.6;
      ws.data[i * 4 + 2] = ws.data[i * 4 + 2] * 0.4 + b * 0.6;
    }
  }
  const regions = nLabels - 1;
  panels.push({ title: `Watershed (${regions} regions)`, image: ws });
  outputs.push({ label: "Watershed", image: ws });
  metrics["Watershed regions"] = regions;

  const edges = new cv.Mat();
  cv.Canny(g8, edges, Number(params.low), Number(params.high));
  const closed = new cv.Mat();
  cv.morphologyEx(edges, closed, cv.MORPH_CLOSE, kernel, new cv.Point(-1, -1), 2);
  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();
  cv.findContours(closed, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
  const minArea = (w * h) / 2000;
  const fill = cv.Mat.zeros(h, w, cv.CV_8UC1);
  let kept = 0;
  for (let i = 0; i < contours.size(); i++) {
    const cnt = contours.get(i);
    if (cv.contourArea(cnt) >= minArea) {
      cv.drawContours(fill, contours, i, new cv.Scalar(255), -1);
      kept++;
    }
    cnt.delete();
  }
  const edgeMask = Uint8ClampedArray.from(fill.data);
  const edgeImg = toImage(
    (() => {
      const c = toCanvas(overlayMask(input, edgeMask, [46, 196, 255], 0.45));
      const g = c.getContext("2d")!;
      const e = Uint8ClampedArray.from(edges.data);
      const ov = g.getImageData(0, 0, w, h);
      for (let i = 0; i < w * h; i++)
        if (e[i]) {
          ov.data[i * 4] = 255;
          ov.data[i * 4 + 1] = 255;
          ov.data[i * 4 + 2] = 255;
        }
      g.putImageData(ov, 0, 0);
      return c;
    })(),
  );
  panels.push({ title: `Edge-based: Canny + ${kept} closed contours`, image: edgeImg });
  outputs.push({ label: "Edge-based contours", image: edgeImg });
  metrics["Closed contours"] = kept;

  for (const m of [src, rgb, g8, bin, kernel, opening, sureBg, dist, blobs, se, localMax, sureFg, unknown, markers, edges, closed, hierarchy, fill]) m.delete();
  contours.delete();

  // Semantic segmentation
  if (params.semantic) {
    const seg = await deeplab(input);
    const color = new ImageData(new Uint8ClampedArray(input.data), w, h);
    for (let i = 0; i < w * h; i++) {
      const l = seg.labels[i];
      if (l === 0) continue;
      const [r, gg, b] = vocColor(l);
      color.data[i * 4] = color.data[i * 4] * 0.4 + r * 0.6;
      color.data[i * 4 + 1] = color.data[i * 4 + 1] * 0.4 + gg * 0.6;
      color.data[i * 4 + 2] = color.data[i * 4 + 2] * 0.4 + b * 0.6;
    }
    const share = (n: number) => `${((n / seg.total) * 100).toFixed(1)}%`;
    const present = [...seg.counts.entries()].filter(([l, n]) => l !== 0 && n / seg.total > 0.002).sort((a, b) => b[1] - a[1]);
    const legend = toImage(
      (() => {
        const c = toCanvas(color);
        const g = c.getContext("2d")!;
        present.forEach(([l], k) => {
          const [r, gg, b] = vocColor(l);
          drawLabel(g, VOC[l], 10, 26 + k * 22, `rgb(${r},${gg},${b})`, "#ffffff");
        });
        return c;
      })(),
    );
    panels.push({ title: "Semantic (DeepLabV3, PASCAL VOC)", image: legend });
    outputs.push({ label: "Semantic segmentation", image: legend });
    metrics["Semantic classes"] = present.map(([l, n]) => `${VOC[l]} ${share(n)}`).join(", ") || "background only";
    metrics["DeepLab input"] = seg.size;
    metrics["DeepLab inference"] = `${seg.ms.toFixed(0)} ms (${seg.provider})`;
  }

  const report = figure(panels, { cols: panels.length > 6 ? 4 : 3, panelWidth: 400, title: "Lab 7: segmentation techniques compared" });
  return { outputs: [{ label: "Report figure", image: report }, ...outputs], metrics };
};

export default segmentation;
