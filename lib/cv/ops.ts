/**
 * Core image operations, written from scratch in TypeScript and kept close
 * to OpenCV's conventions (BORDER_REFLECT_101 borders, Gaussian sigma from
 * kernel size, L1 gradient for Canny, equalizeHist and CLAHE formulas) so the
 * results line up with the Python versions on the lab sheets.
 *
 * Works in a Web Worker: no DOM access.
 */

export type Gray = { w: number; h: number; d: Uint8ClampedArray };
export type Field = { w: number; h: number; d: Float32Array };

/** OpenCV BORDER_REFLECT_101: -1 -> 1, n -> n - 2 */
const reflect = (i: number, n: number) => {
  if (n === 1) return 0;
  while (i < 0 || i >= n) i = i < 0 ? -i : 2 * n - 2 - i;
  return i;
};

/* ---------- conversion ---------- */

/** BT.601 luma, the same weights as cv2.COLOR_BGR2GRAY. */
export function toGray(img: ImageData): Gray {
  const { width: w, height: h, data } = img;
  const d = new Uint8ClampedArray(w * h);
  for (let p = 0, i = 0; p < d.length; p++, i += 4) d[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  return { w, h, d };
}

export function grayToImage(g: Gray | { w: number; h: number; d: ArrayLike<number> }): ImageData {
  const out = new ImageData(g.w, g.h);
  for (let p = 0, i = 0; p < g.w * g.h; p++, i += 4) {
    const v = g.d[p];
    out.data[i] = out.data[i + 1] = out.data[i + 2] = v;
    out.data[i + 3] = 255;
  }
  return out;
}

/** Scale a signed or unbounded field into 0..255 for display. */
export function fieldToImage(f: Field, mode: "abs-max" | "min-max" = "abs-max"): ImageData {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < f.d.length; i++) {
    const v = mode === "abs-max" ? Math.abs(f.d[i]) : f.d[i];
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (mode === "abs-max") lo = 0;
  const span = hi - lo || 1;
  const g = new Uint8ClampedArray(f.d.length);
  for (let i = 0; i < f.d.length; i++) g[i] = (((mode === "abs-max" ? Math.abs(f.d[i]) : f.d[i]) - lo) / span) * 255;
  return grayToImage({ w: f.w, h: f.h, d: g });
}

export function cloneImage(img: ImageData) {
  return new ImageData(new Uint8ClampedArray(img.data), img.width, img.height);
}

/* ---------- filtering ---------- */

/** Gaussian kernel with OpenCV's default sigma for a given size. */
export function gaussianKernel(ksize: number, sigma = 0) {
  const s = sigma > 0 ? sigma : 0.3 * ((ksize - 1) * 0.5 - 1) + 0.8;
  const r = (ksize - 1) / 2;
  const k = new Float32Array(ksize);
  let sum = 0;
  for (let i = 0; i < ksize; i++) {
    const x = i - r;
    k[i] = Math.exp(-(x * x) / (2 * s * s));
    sum += k[i];
  }
  for (let i = 0; i < ksize; i++) k[i] /= sum;
  return k;
}

/** Separable 1D convolution in x then y, reflect-101 borders, float output. */
export function separable(src: { w: number; h: number; d: ArrayLike<number> }, kx: ArrayLike<number>, ky: ArrayLike<number>): Field {
  const { w, h } = src;
  const rx = (kx.length - 1) / 2;
  const ry = (ky.length - 1) / 2;
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let k = 0; k < kx.length; k++) s += src.d[row + reflect(x + k - rx, w)] * kx[k];
      tmp[row + x] = s;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let k = 0; k < ky.length; k++) s += tmp[reflect(y + k - ry, h) * w + x] * ky[k];
      out[y * w + x] = s;
    }
  }
  return { w, h, d: out };
}

export function gaussianBlur(g: Gray, ksize: number, sigma = 0): Gray {
  const k = gaussianKernel(ksize, sigma);
  const f = separable(g, k, k);
  const d = new Uint8ClampedArray(f.d.length);
  for (let i = 0; i < d.length; i++) d[i] = Math.round(f.d[i]);
  return { w: g.w, h: g.h, d };
}

/** 3x3 Sobel derivative, as cv2.Sobel(src, CV_64F, dx, dy, ksize=3). */
export function sobel(g: { w: number; h: number; d: ArrayLike<number> }, dx: 0 | 1, dy: 0 | 1): Field {
  const smooth = [1, 2, 1];
  const diff = [-1, 0, 1];
  return separable(g, dx ? diff : smooth, dy ? diff : smooth);
}

export function magnitude(gx: Field, gy: Field): Field {
  const d = new Float32Array(gx.d.length);
  for (let i = 0; i < d.length; i++) d[i] = Math.hypot(gx.d[i], gy.d[i]);
  return { w: gx.w, h: gx.h, d };
}

/* ---------- Canny ---------- */

export type CannyStages = {
  magnitude: Field;
  suppressed: Field;
  thresholded: Uint8ClampedArray;
  edges: Uint8ClampedArray;
};

/**
 * Canny edge detector, following cv2.Canny(img, low, high): 3x3 Sobel,
 * L1 gradient magnitude, non-maximum suppression in four directions, double
 * threshold, and hysteresis with 8-connectivity. Expects an already
 * smoothed image, as in the lab sheet's GaussianBlur then Canny.
 */
export function canny(g: Gray, low: number, high: number): CannyStages {
  const { w, h } = g;
  const gx = sobel(g, 1, 0);
  const gy = sobel(g, 0, 1);
  const mag = new Float32Array(w * h);
  for (let i = 0; i < mag.length; i++) mag[i] = Math.abs(gx.d[i]) + Math.abs(gy.d[i]);

  const TAN22 = Math.tan(Math.PI / 8);
  const TAN67 = Math.tan((3 * Math.PI) / 8);
  const nms = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const m = mag[i];
      if (m === 0) continue;
      const ax = Math.abs(gx.d[i]);
      const ay = Math.abs(gy.d[i]);
      let a: number;
      let b: number;
      if (ay <= ax * TAN22) {
        a = mag[i - 1];
        b = mag[i + 1];
      } else if (ay >= ax * TAN67) {
        a = mag[i - w];
        b = mag[i + w];
      } else if (gx.d[i] * gy.d[i] > 0) {
        a = mag[i - w - 1];
        b = mag[i + w + 1];
      } else {
        a = mag[i - w + 1];
        b = mag[i + w - 1];
      }
      if (m > a && m >= b) nms[i] = m;
    }
  }

  const STRONG = 255;
  const WEAK = 128;
  const th = new Uint8ClampedArray(w * h);
  for (let i = 0; i < th.length; i++) th[i] = nms[i] > high ? STRONG : nms[i] > low ? WEAK : 0;

  const edges = new Uint8ClampedArray(w * h);
  const stack: number[] = [];
  for (let i = 0; i < th.length; i++) {
    if (th[i] !== STRONG || edges[i]) continue;
    edges[i] = 255;
    stack.push(i);
    while (stack.length) {
      const p = stack.pop()!;
      const px = p % w;
      const py = (p - px) / w;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = px + dx;
          const ny = py + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const q = ny * w + nx;
          if (!edges[q] && th[q] >= WEAK) {
            edges[q] = 255;
            stack.push(q);
          }
        }
    }
  }
  return { magnitude: { w, h, d: mag }, suppressed: { w, h, d: nms }, thresholded: th, edges };
}

/* ---------- histograms and contrast ---------- */

export function histogram(d: ArrayLike<number>) {
  const bins = new Uint32Array(256);
  for (let i = 0; i < d.length; i++) bins[d[i] | 0]++;
  return bins;
}

export function stats(d: ArrayLike<number>) {
  let min = 255;
  let max = 0;
  let sum = 0;
  let sq = 0;
  for (let i = 0; i < d.length; i++) {
    const v = d[i];
    if (v < min) min = v;
    if (v > max) max = v;
    sum += v;
    sq += v * v;
  }
  const mean = sum / d.length;
  return { min, max, mean, std: Math.sqrt(Math.max(0, sq / d.length - mean * mean)) };
}

export function applyLut(d: ArrayLike<number>, lut: ArrayLike<number>) {
  const out = new Uint8ClampedArray(d.length);
  for (let i = 0; i < d.length; i++) out[i] = lut[d[i] | 0];
  return out;
}

/** cv2.equalizeHist: the first occupied level maps to 0, the CDF stretches the rest to 255. */
export function equalizeLut(d: ArrayLike<number>) {
  const hist = histogram(d);
  const lut = new Uint8ClampedArray(256);
  let i0 = 0;
  while (i0 < 255 && hist[i0] === 0) i0++;
  const total = d.length;
  if (hist[i0] === total) {
    lut.fill(i0);
    return lut;
  }
  const scale = 255 / (total - hist[i0]);
  let sum = 0;
  for (let i = i0 + 1; i < 256; i++) {
    sum += hist[i];
    lut[i] = Math.round(sum * scale);
  }
  return lut;
}

export function equalize(d: ArrayLike<number>) {
  return applyLut(d, equalizeLut(d));
}

/** Linear contrast stretch between the given lower and upper percentiles. */
export function stretch(d: ArrayLike<number>, lowPct = 0, highPct = 0) {
  const hist = histogram(d);
  const n = d.length;
  let acc = 0;
  let lo = 0;
  while (lo < 255 && acc + hist[lo] <= (n * lowPct) / 100) acc += hist[lo++];
  acc = 0;
  let hi = 255;
  while (hi > 0 && acc + hist[hi] <= (n * highPct) / 100) acc += hist[hi--];
  const span = Math.max(1, hi - lo);
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) lut[v] = ((v - lo) * 255) / span;
  return { data: applyLut(d, lut), lo, hi };
}

/**
 * CLAHE in the manner of cv2.createCLAHE(clipLimit, tileGridSize): per-tile
 * histograms clipped at clipLimit x (tile area / 256), excess redistributed,
 * tile mappings blended bilinearly.
 */
export function clahe(g: Gray, clipLimit = 2, tiles = 8): Uint8ClampedArray {
  const { w, h, d } = g;
  const tw = Math.ceil(w / tiles);
  const thh = Math.ceil(h / tiles);
  const luts: Uint8ClampedArray[] = [];
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const x0 = tx * tw;
      const y0 = ty * thh;
      const x1 = Math.min(w, x0 + tw);
      const y1 = Math.min(h, y0 + thh);
      const hist = new Float64Array(256);
      let area = 0;
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          hist[d[y * w + x]]++;
          area++;
        }
      area = Math.max(1, area);
      if (clipLimit > 0) {
        const clip = Math.max(1, (clipLimit * area) / 256);
        let excess = 0;
        for (let i = 0; i < 256; i++)
          if (hist[i] > clip) {
            excess += hist[i] - clip;
            hist[i] = clip;
          }
        const add = excess / 256;
        for (let i = 0; i < 256; i++) hist[i] += add;
      }
      const lut = new Uint8ClampedArray(256);
      let sum = 0;
      for (let i = 0; i < 256; i++) {
        sum += hist[i];
        lut[i] = (sum * 255) / area;
      }
      luts.push(lut);
    }
  }
  const out = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++) {
    const fy = (y + 0.5) / thh - 0.5;
    const ty0 = Math.max(0, Math.min(tiles - 1, Math.floor(fy)));
    const ty1 = Math.min(tiles - 1, ty0 + 1);
    const wy = Math.max(0, Math.min(1, fy - ty0));
    for (let x = 0; x < w; x++) {
      const fx = (x + 0.5) / tw - 0.5;
      const tx0 = Math.max(0, Math.min(tiles - 1, Math.floor(fx)));
      const tx1 = Math.min(tiles - 1, tx0 + 1);
      const wx = Math.max(0, Math.min(1, fx - tx0));
      const v = d[y * w + x];
      const a = luts[ty0 * tiles + tx0][v];
      const b = luts[ty0 * tiles + tx1][v];
      const c = luts[ty1 * tiles + tx0][v];
      const e = luts[ty1 * tiles + tx1][v];
      out[y * w + x] = (1 - wy) * ((1 - wx) * a + wx * b) + wy * ((1 - wx) * c + wx * e);
    }
  }
  return out;
}

/* ---------- color spaces ---------- */

/** Equalize only luminance: Y of YUV (BT.601) or V of HSV. */
export function equalizeColor(img: ImageData, space: "yuv" | "hsv"): ImageData {
  const { width: w, height: h, data } = img;
  const n = w * h;
  const out = new ImageData(w, h);
  if (space === "yuv") {
    const Y = new Uint8ClampedArray(n);
    const U = new Float32Array(n);
    const V = new Float32Array(n);
    for (let p = 0, i = 0; p < n; p++, i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      Y[p] = y;
      U[p] = 0.492 * (b - y);
      V[p] = 0.877 * (r - y);
    }
    const Ye = equalize(Y);
    for (let p = 0, i = 0; p < n; p++, i += 4) {
      const y = Ye[p];
      out.data[i] = y + 1.14 * V[p];
      out.data[i + 1] = y - 0.395 * U[p] - 0.581 * V[p];
      out.data[i + 2] = y + 2.032 * U[p];
      out.data[i + 3] = 255;
    }
    return out;
  }
  const H = new Float32Array(n);
  const S = new Float32Array(n);
  const Vv = new Uint8ClampedArray(n);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const r = data[i] / 255;
    const g = data[i + 1] / 255;
    const b = data[i + 2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const c = max - min;
    let hue = 0;
    if (c > 0) {
      if (max === r) hue = ((g - b) / c) % 6;
      else if (max === g) hue = (b - r) / c + 2;
      else hue = (r - g) / c + 4;
    }
    H[p] = (hue * 60 + 360) % 360;
    S[p] = max === 0 ? 0 : c / max;
    Vv[p] = max * 255;
  }
  const Ve = equalize(Vv);
  for (let p = 0, i = 0; p < n; p++, i += 4) {
    const v = Ve[p] / 255;
    const c = v * S[p];
    const x = c * (1 - Math.abs(((H[p] / 60) % 2) - 1));
    const m = v - c;
    const hh = H[p];
    const [r, g, b] = hh < 60 ? [c, x, 0] : hh < 120 ? [x, c, 0] : hh < 180 ? [0, c, x] : hh < 240 ? [0, x, c] : hh < 300 ? [x, 0, c] : [c, 0, x];
    out.data[i] = (r + m) * 255;
    out.data[i + 1] = (g + m) * 255;
    out.data[i + 2] = (b + m) * 255;
    out.data[i + 3] = 255;
  }
  return out;
}

/* ---------- segmentation primitives ---------- */

/** Otsu's threshold: maximizes between-class variance over the histogram. */
export function otsu(d: ArrayLike<number>) {
  const hist = histogram(d);
  const total = d.length;
  let sumAll = 0;
  for (let i = 0; i < 256; i++) sumAll += i * hist[i];
  let wB = 0;
  let sumB = 0;
  let best = 0;
  let bestVar = -1;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sumAll - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > bestVar) {
      bestVar = between;
      best = t;
    }
  }
  return best;
}

export function threshold(d: ArrayLike<number>, t: number, invert = false) {
  const out = new Uint8ClampedArray(d.length);
  for (let i = 0; i < d.length; i++) out[i] = d[i] > t !== invert ? 255 : 0;
  return out;
}

/** cv2.adaptiveThreshold with MEAN_C or GAUSSIAN_C. */
export function adaptiveThreshold(g: Gray, blockSize: number, C: number, method: "mean" | "gaussian", invert = false) {
  const k =
    method === "gaussian"
      ? gaussianKernel(blockSize)
      : Float32Array.from({ length: blockSize }, () => 1 / blockSize);
  const local = separable(g, k, k);
  const out = new Uint8ClampedArray(g.d.length);
  for (let i = 0; i < out.length; i++) out[i] = g.d[i] > local.d[i] - C !== invert ? 255 : 0;
  return out;
}

/**
 * Region growing from a seed: 4-connected pixels join while their intensity
 * stays within `tol` of the running region mean.
 */
export function regionGrow(g: Gray, seedX: number, seedY: number, tol: number) {
  const { w, h, d } = g;
  const mask = new Uint8ClampedArray(w * h);
  const sx = Math.max(0, Math.min(w - 1, Math.round(seedX)));
  const sy = Math.max(0, Math.min(h - 1, Math.round(seedY)));
  const start = sy * w + sx;
  let sum = d[start];
  let count = 1;
  mask[start] = 255;
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  queue[tail++] = start;
  while (head < tail) {
    const p = queue[head++];
    const px = p % w;
    const py = (p - px) / w;
    const mean = sum / count;
    const ns = [px > 0 ? p - 1 : -1, px < w - 1 ? p + 1 : -1, py > 0 ? p - w : -1, py < h - 1 ? p + w : -1];
    for (const q of ns) {
      if (q < 0 || mask[q]) continue;
      if (Math.abs(d[q] - mean) <= tol) {
        mask[q] = 255;
        sum += d[q];
        count++;
        queue[tail++] = q;
      }
    }
  }
  return { mask, pixels: count };
}

/* ---------- geometry ---------- */

export function crop(img: ImageData, x: number, y: number, cw: number, ch: number): ImageData {
  const x0 = Math.max(0, Math.min(img.width - 1, Math.round(x)));
  const y0 = Math.max(0, Math.min(img.height - 1, Math.round(y)));
  const w = Math.max(1, Math.min(img.width - x0, Math.round(cw)));
  const h = Math.max(1, Math.min(img.height - y0, Math.round(ch)));
  const out = new ImageData(w, h);
  for (let row = 0; row < h; row++) {
    const s = ((y0 + row) * img.width + x0) * 4;
    out.data.set(img.data.subarray(s, s + w * 4), row * w * 4);
  }
  return out;
}

/** Resize with nearest-neighbour or bilinear interpolation (pixel-center aligned, like cv2.resize). */
export function resize(img: ImageData, w: number, h: number, mode: "nearest" | "bilinear"): ImageData {
  const out = new ImageData(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  const sx = img.width / out.width;
  const sy = img.height / out.height;
  const src = img.data;
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      const o = (y * out.width + x) * 4;
      if (mode === "nearest") {
        const ix = Math.min(img.width - 1, Math.floor(x * sx));
        const iy = Math.min(img.height - 1, Math.floor(y * sy));
        const i = (iy * img.width + ix) * 4;
        out.data[o] = src[i];
        out.data[o + 1] = src[i + 1];
        out.data[o + 2] = src[i + 2];
        out.data[o + 3] = 255;
      } else {
        const fx = Math.max(0, (x + 0.5) * sx - 0.5);
        const fy = Math.max(0, (y + 0.5) * sy - 0.5);
        const x0 = Math.min(img.width - 1, Math.floor(fx));
        const y0 = Math.min(img.height - 1, Math.floor(fy));
        const x1 = Math.min(img.width - 1, x0 + 1);
        const y1 = Math.min(img.height - 1, y0 + 1);
        const ax = fx - x0;
        const ay = fy - y0;
        for (let c = 0; c < 3; c++) {
          const a = src[(y0 * img.width + x0) * 4 + c];
          const b = src[(y0 * img.width + x1) * 4 + c];
          const d = src[(y1 * img.width + x0) * 4 + c];
          const e = src[(y1 * img.width + x1) * 4 + c];
          out.data[o + c] = (1 - ay) * ((1 - ax) * a + ax * b) + ay * ((1 - ax) * d + ax * e);
        }
        out.data[o + 3] = 255;
      }
    }
  }
  return out;
}

/** Exact 90-degree rotations, like cv2.rotate. */
export function rotate90(img: ImageData, turn: "cw" | "ccw" | "180"): ImageData {
  const { width: w, height: h, data } = img;
  const out = turn === "180" ? new ImageData(w, h) : new ImageData(h, w);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let nx: number;
      let ny: number;
      if (turn === "cw") {
        nx = h - 1 - y;
        ny = x;
      } else if (turn === "ccw") {
        nx = y;
        ny = w - 1 - x;
      } else {
        nx = w - 1 - x;
        ny = h - 1 - y;
      }
      const i = (y * w + x) * 4;
      const o = (ny * out.width + nx) * 4;
      out.data[o] = data[i];
      out.data[o + 1] = data[i + 1];
      out.data[o + 2] = data[i + 2];
      out.data[o + 3] = 255;
    }
  return out;
}

/** Overlay a binary mask on a color image. */
export function overlayMask(img: ImageData, mask: ArrayLike<number>, rgb: [number, number, number], alpha = 0.5): ImageData {
  const out = cloneImage(img);
  for (let p = 0, i = 0; p < mask.length; p++, i += 4) {
    if (!mask[p]) continue;
    out.data[i] = out.data[i] * (1 - alpha) + rgb[0] * alpha;
    out.data[i + 1] = out.data[i + 1] * (1 - alpha) + rgb[1] * alpha;
    out.data[i + 2] = out.data[i + 2] * (1 - alpha) + rgb[2] * alpha;
  }
  return out;
}
