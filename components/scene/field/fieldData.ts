/**
 * Everything the Pixel Field needs, derived from one real photograph
 * (lib/cv/photos.ts) downsampled to the field resolution.
 *
 * These are real (if compact) computer vision passes, not illustrations:
 * the edge chapter lights pixels by Sobel magnitude, the histogram chapter
 * stacks every pixel into its intensity bin, the PCA chapter places pixels
 * by color and draws the true eigenvectors of their covariance, the
 * segmentation chapter separates the k-means clusters, and the SURF chapter
 * marks local maxima of the Hessian determinant.
 */

import { HERO_OBJECTS, HERO_PHOTO, loadImageElement, resample, type AnnotatedObject } from "@/lib/cv/photos";

export const HIST_BINS = 48;
export const HIST_DEPTH = 6;
export const KMEANS_K = 5;

export type Keypoint = { u: number; v: number; scale: number; angle: number; response: number };

export type FieldData = {
  width: number;
  height: number;
  count: number;
  color: Float32Array; // rgb per pixel, 0..1
  lum: Float32Array;
  edge: Float32Array; // 0..1
  hist: Float32Array; // xyz per pixel, normalized 0..1
  cluster: Float32Array; // cluster index per pixel
  clusterColor: Float32Array; // rgb per pixel (its centroid)
  mean: [number, number, number];
  /** Columns are eigenvectors, sorted by eigenvalue descending */
  eigvec: number[][];
  eigval: number[];
  keypoints: Keypoint[];
  objects: AnnotatedObject[];
};

const cache = new Map<string, Promise<FieldData>>();

/** A neutral gradient, used only if the photo cannot be loaded. */
function fallbackImage(w: number, h: number) {
  const img = new ImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const v = 40 + (160 * y) / h + 30 * Math.sin(x / 6);
      img.data[i] = v;
      img.data[i + 1] = v * 0.95;
      img.data[i + 2] = v * 1.05;
      img.data[i + 3] = 255;
    }
  return img;
}

/** Load the hero photo once per field size and analyze it. */
export function getFieldData(width: number, height: number): Promise<FieldData> {
  const key = `${width}x${height}`;
  let p = cache.get(key);
  if (!p) {
    p = loadImageElement(HERO_PHOTO.src)
      .then((img) => resample(img, width, height))
      .catch(() => fallbackImage(width, height))
      .then(analyze);
    cache.set(key, p);
  }
  return p;
}

function analyze(img: ImageData): FieldData {
  const { width, height, data } = img;
  const count = width * height;
  const color = new Float32Array(count * 3);
  const lum = new Float32Array(count);

  for (let p = 0; p < count; p++) {
    const r = data[p * 4] / 255;
    const g = data[p * 4 + 1] / 255;
    const b = data[p * 4 + 2] / 255;
    color[p * 3] = r;
    color[p * 3 + 1] = g;
    color[p * 3 + 2] = b;
    lum[p] = 0.299 * r + 0.587 * g + 0.114 * b;
  }

  const at = (x: number, y: number) =>
    lum[Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))];

  // Sobel gradient magnitude, normalized to the image maximum
  const edge = new Float32Array(count);
  let maxEdge = 1e-6;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const gx =
        -at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1) + at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1);
      const gy =
        -at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1) + at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1);
      const m = Math.hypot(gx, gy);
      edge[y * width + x] = m;
      if (m > maxEdge) maxEdge = m;
    }
  }
  for (let p = 0; p < count; p++) edge[p] = Math.min(1, edge[p] / (maxEdge * 0.55));

  // Histogram stacking: each pixel takes the next free slot in its bin
  const fill = new Uint32Array(HIST_BINS);
  const slot = new Uint32Array(count);
  const binOf = new Uint16Array(count);
  for (let p = 0; p < count; p++) {
    const bin = Math.min(HIST_BINS - 1, Math.floor(lum[p] * HIST_BINS));
    binOf[p] = bin;
    slot[p] = fill[bin]++;
  }
  let maxStack = 1;
  for (let b = 0; b < HIST_BINS; b++) maxStack = Math.max(maxStack, Math.ceil(fill[b] / HIST_DEPTH));
  const hist = new Float32Array(count * 3);
  for (let p = 0; p < count; p++) {
    hist[p * 3] = (binOf[p] + 0.5) / HIST_BINS;
    hist[p * 3 + 1] = Math.floor(slot[p] / HIST_DEPTH) / maxStack;
    hist[p * 3 + 2] = ((slot[p] % HIST_DEPTH) + 0.5) / HIST_DEPTH;
  }

  // PCA on RGB
  const mean: [number, number, number] = [0, 0, 0];
  for (let p = 0; p < count; p++) {
    mean[0] += color[p * 3];
    mean[1] += color[p * 3 + 1];
    mean[2] += color[p * 3 + 2];
  }
  mean[0] /= count;
  mean[1] /= count;
  mean[2] /= count;
  const cov = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (let p = 0; p < count; p++) {
    const d = [color[p * 3] - mean[0], color[p * 3 + 1] - mean[1], color[p * 3 + 2] - mean[2]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cov[i][j] += d[i] * d[j];
  }
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cov[i][j] /= count - 1;
  const { values, vectors } = jacobiEigen3(cov);

  // k-means on RGB, deterministic init from luminance quantiles
  const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => lum[a] - lum[b]);
  const centroids: number[][] = [];
  for (let k = 0; k < KMEANS_K; k++) {
    const p = order[Math.floor(((k + 0.5) / KMEANS_K) * count)];
    centroids.push([color[p * 3], color[p * 3 + 1], color[p * 3 + 2]]);
  }
  const assign = new Uint8Array(count);
  for (let iter = 0; iter < 10; iter++) {
    const sums = centroids.map(() => [0, 0, 0, 0]);
    for (let p = 0; p < count; p++) {
      let best = 0;
      let bestD = Infinity;
      for (let k = 0; k < KMEANS_K; k++) {
        const dr = color[p * 3] - centroids[k][0];
        const dg = color[p * 3 + 1] - centroids[k][1];
        const db = color[p * 3 + 2] - centroids[k][2];
        const d = dr * dr + dg * dg + db * db;
        if (d < bestD) {
          bestD = d;
          best = k;
        }
      }
      assign[p] = best;
      sums[best][0] += color[p * 3];
      sums[best][1] += color[p * 3 + 1];
      sums[best][2] += color[p * 3 + 2];
      sums[best][3] += 1;
    }
    for (let k = 0; k < KMEANS_K; k++) {
      if (sums[k][3] > 0) centroids[k] = [sums[k][0] / sums[k][3], sums[k][1] / sums[k][3], sums[k][2] / sums[k][3]];
    }
  }
  // Order clusters dark to light so depth layers read front to back
  const rank = centroids
    .map((c, k) => ({ k, l: 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] }))
    .sort((a, b) => a.l - b.l)
    .map((e) => e.k);
  const rankOf = new Uint8Array(KMEANS_K);
  rank.forEach((k, i) => (rankOf[k] = i));
  const cluster = new Float32Array(count);
  const clusterColor = new Float32Array(count * 3);
  for (let p = 0; p < count; p++) {
    const k = assign[p];
    cluster[p] = rankOf[k];
    clusterColor[p * 3] = centroids[k][0];
    clusterColor[p * 3 + 1] = centroids[k][1];
    clusterColor[p * 3 + 2] = centroids[k][2];
  }

  return {
    width,
    height,
    count,
    color,
    lum,
    edge,
    hist,
    cluster,
    clusterColor,
    mean,
    eigvec: vectors,
    eigval: values,
    keypoints: hessianKeypoints(lum, width, height, 28),
    objects: HERO_OBJECTS,
  };
}

/**
 * Determinant-of-Hessian blob detector at two scales with 3x3 non-maximum
 * suppression: the core idea behind SURF's Fast-Hessian, at toy size.
 */
function hessianKeypoints(lum: Float32Array, w: number, h: number, max: number): Keypoint[] {
  const blur = (src: Float32Array, r: number) => {
    const tmp = new Float32Array(src.length);
    const out = new Float32Array(src.length);
    const n = 2 * r + 1;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += src[y * w + Math.min(w - 1, Math.max(0, x + k))];
        tmp[y * w + x] = s / n;
      }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += tmp[Math.min(h - 1, Math.max(0, y + k)) * w + x];
        out[y * w + x] = s / n;
      }
    return out;
  };

  const found: Keypoint[] = [];
  for (const [r, scale] of [
    [1, 1.6],
    [2, 2.8],
  ] as const) {
    const L = blur(lum, r);
    const at = (x: number, y: number) => L[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
    const det = new Float32Array(w * h);
    for (let y = 2; y < h - 2; y++)
      for (let x = 2; x < w - 2; x++) {
        const dxx = at(x + 1, y) - 2 * at(x, y) + at(x - 1, y);
        const dyy = at(x, y + 1) - 2 * at(x, y) + at(x, y - 1);
        const dxy = (at(x + 1, y + 1) - at(x - 1, y + 1) - at(x + 1, y - 1) + at(x - 1, y - 1)) / 4;
        det[y * w + x] = (dxx * dyy - 0.81 * dxy * dxy) * scale * scale;
      }
    for (let y = 3; y < h - 3; y++)
      for (let x = 3; x < w - 3; x++) {
        const v = det[y * w + x];
        if (v <= 0) continue;
        let isMax = true;
        for (let dy = -1; dy <= 1 && isMax; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            if ((dx || dy) && det[(y + dy) * w + x + dx] >= v) {
              isMax = false;
              break;
            }
          }
        if (!isMax) continue;
        const gx = at(x + 1, y) - at(x - 1, y);
        const gy = at(x, y + 1) - at(x, y - 1);
        found.push({ u: (x + 0.5) / w, v: (y + 0.5) / h, scale, angle: Math.atan2(gy, gx), response: v });
      }
  }
  found.sort((a, b) => b.response - a.response);
  // Spread them out: drop points too close to a stronger one
  const kept: Keypoint[] = [];
  for (const k of found) {
    if (kept.every((q) => Math.hypot((q.u - k.u) * w, (q.v - k.v) * h) > 4)) kept.push(k);
    if (kept.length >= max) break;
  }
  return kept;
}

/** Eigen decomposition of a symmetric 3x3 matrix (cyclic Jacobi). */
function jacobiEigen3(m: number[][]) {
  const a = m.map((row) => row.slice());
  const v = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  for (let sweep = 0; sweep < 24; sweep++) {
    let off = 0;
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) off += a[i][j] * a[i][j];
    if (off < 1e-14) break;
    for (let p = 0; p < 3; p++)
      for (let q = p + 1; q < 3; q++) {
        if (Math.abs(a[p][q]) < 1e-12) continue;
        const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < 3; k++) {
          const akp = a[k][p];
          const akq = a[k][q];
          a[k][p] = c * akp - s * akq;
          a[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < 3; k++) {
          const apk = a[p][k];
          const aqk = a[q][k];
          a[p][k] = c * apk - s * aqk;
          a[q][k] = s * apk + c * aqk;
        }
        for (let k = 0; k < 3; k++) {
          const vkp = v[k][p];
          const vkq = v[k][q];
          v[k][p] = c * vkp - s * vkq;
          v[k][q] = s * vkp + c * vkq;
        }
      }
  }
  const idx = [0, 1, 2].sort((i, j) => a[j][j] - a[i][i]);
  return {
    values: idx.map((i) => a[i][i]),
    vectors: idx.map((i) => [v[0][i], v[1][i], v[2][i]]),
  };
}
