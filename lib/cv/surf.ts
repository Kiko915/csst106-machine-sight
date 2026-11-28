/**
 * SURF (Speeded-Up Robust Features), implemented from Bay, Tuytelaars and
 * Van Gool (2006). OpenCV only ships SURF in its non-free contrib module, so
 * it is written out here in full.
 *
 * Responses are computed on 0..255 intensities and each box lobe is
 * normalized by its own area, exactly as OpenCV's resizeHaarPattern does, so
 * hessianThreshold has the same scale as cv2.xfeatures2d.SURF_create.
 */

import type { Gray } from "./ops";

export type Keypoint = {
  x: number;
  y: number;
  /** Feature scale (sigma), 1.2 at the 9 x 9 filter */
  scale: number;
  /** Orientation in radians; 0 for U-SURF */
  angle: number;
  response: number;
  laplacian: 1 | -1;
};

export type Feature = Keypoint & { desc: Float32Array };

class Integral {
  readonly w: number;
  readonly h: number;
  private s: Float64Array;
  constructor(g: Gray) {
    this.w = g.w;
    this.h = g.h;
    const W = g.w + 1;
    this.s = new Float64Array(W * (g.h + 1));
    for (let y = 0; y < g.h; y++) {
      let row = 0;
      for (let x = 0; x < g.w; x++) {
        row += g.d[y * g.w + x];
        this.s[(y + 1) * W + x + 1] = this.s[y * W + x + 1] + row;
      }
    }
  }
  /** Sum over rows [r, r + rows), cols [c, c + cols), clipped to the image. */
  box(r: number, c: number, rows: number, cols: number) {
    const W = this.w + 1;
    const r0 = Math.max(0, Math.min(this.h, Math.round(r)));
    const c0 = Math.max(0, Math.min(this.w, Math.round(c)));
    const r1 = Math.max(0, Math.min(this.h, Math.round(r + rows)));
    const c1 = Math.max(0, Math.min(this.w, Math.round(c + cols)));
    return this.s[r1 * W + c1] - this.s[r0 * W + c1] - this.s[r1 * W + c0] + this.s[r0 * W + c0];
  }
  haarX(r: number, c: number, s: number) {
    const h = s / 2;
    return this.box(r - h, c, s, h) - this.box(r - h, c - h, s, h);
  }
  haarY(r: number, c: number, s: number) {
    const h = s / 2;
    return this.box(r, c - h, h, s) - this.box(r - h, c - h, h, s);
  }
}

type Layer = { size: number; det: Float32Array; lap: Int8Array };

const OCTAVES = 4;
const LAYERS = 4;

/** Detect SURF keypoints with the Fast-Hessian detector. */
export function detectSurf(g: Gray, hessianThreshold: number): { keypoints: Keypoint[]; ii: Integral } {
  const ii = new Integral(g);
  const keypoints: Keypoint[] = [];

  for (let o = 0; o < OCTAVES; o++) {
    const step = 1 << o;
    const cols = Math.floor(g.w / step);
    const rows = Math.floor(g.h / step);
    if (cols < 8 || rows < 8) break;
    const layers: Layer[] = [];
    for (let i = 0; i < LAYERS; i++) {
      const size = 3 * ((1 << (o + 1)) * (i + 1) + 1);
      const l = size / 3;
      const b = (size - 1) / 2;
      // Lobe areas: l x (2l - 1) for Dxx and Dyy, l x l for Dxy
      const invA = 1 / (l * (2 * l - 1));
      const invB = 1 / (l * l);
      const det = new Float32Array(rows * cols);
      const lap = new Int8Array(rows * cols);
      for (let ry = 0; ry < rows; ry++) {
        const r = ry * step;
        if (r - b < 0 || r + b >= g.h) continue;
        for (let rx = 0; rx < cols; rx++) {
          const c = rx * step;
          if (c - b < 0 || c + b >= g.w) continue;
          const Dxx = (ii.box(r - l + 1, c - b, 2 * l - 1, size) - 3 * ii.box(r - l + 1, c - Math.floor(l / 2), 2 * l - 1, l)) * invA;
          const Dyy = (ii.box(r - b, c - l + 1, size, 2 * l - 1) - 3 * ii.box(r - Math.floor(l / 2), c - l + 1, l, 2 * l - 1)) * invA;
          const Dxy =
            (ii.box(r - l, c + 1, l, l) + ii.box(r + 1, c - l, l, l) - ii.box(r - l, c - l, l, l) - ii.box(r + 1, c + 1, l, l)) * invB;
          det[ry * cols + rx] = Dxx * Dyy - 0.81 * Dxy * Dxy;
          lap[ry * cols + rx] = Dxx + Dyy >= 0 ? 1 : -1;
        }
      }
      layers.push({ size, det, lap });
    }

    // 3 x 3 x 3 non-maximum suppression on the two middle layers
    for (let i = 1; i < LAYERS - 1; i++) {
      const L = layers[i];
      const margin = Math.ceil((layers[i + 1].size - 1) / 2 / step) + 1;
      for (let ry = margin; ry < rows - margin; ry++) {
        for (let rx = margin; rx < cols - margin; rx++) {
          const v = L.det[ry * cols + rx];
          if (v < hessianThreshold) continue;
          let isMax = true;
          for (let k = -1; k <= 1 && isMax; k++) {
            const D = layers[i + k].det;
            for (let dy = -1; dy <= 1 && isMax; dy++)
              for (let dx = -1; dx <= 1; dx++) {
                if (k === 0 && dy === 0 && dx === 0) continue;
                if (D[(ry + dy) * cols + rx + dx] >= v) {
                  isMax = false;
                  break;
                }
              }
          }
          if (!isMax) continue;

          // Sub-pixel and sub-scale refinement by a 3D quadratic fit
          const at = (k: number, dy: number, dx: number) => layers[i + k].det[(ry + dy) * cols + rx + dx];
          const dxv = (at(0, 0, 1) - at(0, 0, -1)) / 2;
          const dyv = (at(0, 1, 0) - at(0, -1, 0)) / 2;
          const dsv = (at(1, 0, 0) - at(-1, 0, 0)) / 2;
          const dxx = at(0, 0, 1) + at(0, 0, -1) - 2 * v;
          const dyy = at(0, 1, 0) + at(0, -1, 0) - 2 * v;
          const dss = at(1, 0, 0) + at(-1, 0, 0) - 2 * v;
          const dxy = (at(0, 1, 1) - at(0, 1, -1) - at(0, -1, 1) + at(0, -1, -1)) / 4;
          const dxs = (at(1, 0, 1) - at(1, 0, -1) - at(-1, 0, 1) + at(-1, 0, -1)) / 4;
          const dys = (at(1, 1, 0) - at(1, -1, 0) - at(-1, 1, 0) + at(-1, -1, 0)) / 4;
          const off = solve3([dxx, dxy, dxs, dxy, dyy, dys, dxs, dys, dss], [-dxv, -dyv, -dsv]);
          let ox = 0;
          let oy = 0;
          let os = 0;
          if (off && Math.abs(off[0]) < 0.5 && Math.abs(off[1]) < 0.5 && Math.abs(off[2]) < 0.5) [ox, oy, os] = off;
          const sizeStep = layers[i + 1].size - L.size;
          const size = L.size + os * sizeStep;
          keypoints.push({
            x: (rx + ox) * step,
            y: (ry + oy) * step,
            scale: (1.2 * size) / 9,
            angle: 0,
            response: v,
            laplacian: L.lap[ry * cols + rx] as 1 | -1,
          });
        }
      }
    }
  }
  return { keypoints, ii };
}

function solve3(m: number[], b: number[]): [number, number, number] | null {
  const [a, bb, c, d, e, f, g, h, k] = m;
  const det = a * (e * k - f * h) - bb * (d * k - f * g) + c * (d * h - e * g);
  if (Math.abs(det) < 1e-12) return null;
  const inv = [
    (e * k - f * h) / det,
    (c * h - bb * k) / det,
    (bb * f - c * e) / det,
    (f * g - d * k) / det,
    (a * k - c * g) / det,
    (c * d - a * f) / det,
    (d * h - e * g) / det,
    (bb * g - a * h) / det,
    (a * e - bb * d) / det,
  ];
  return [
    inv[0] * b[0] + inv[1] * b[1] + inv[2] * b[2],
    inv[3] * b[0] + inv[4] * b[1] + inv[5] * b[2],
    inv[6] * b[0] + inv[7] * b[1] + inv[8] * b[2],
  ];
}

/** Dominant orientation from Haar responses in a 60 degree sliding window. */
function orientation(ii: Integral, kp: Keypoint) {
  const s = Math.max(1, Math.round(kp.scale));
  const resp: { a: number; x: number; y: number }[] = [];
  for (let i = -6; i <= 6; i++)
    for (let j = -6; j <= 6; j++) {
      if (i * i + j * j >= 36) continue;
      const g = Math.exp(-(i * i + j * j) / (2 * 2.5 * 2.5));
      const rx = g * ii.haarX(kp.y + j * s, kp.x + i * s, 4 * s);
      const ry = g * ii.haarY(kp.y + j * s, kp.x + i * s, 4 * s);
      resp.push({ a: Math.atan2(ry, rx), x: rx, y: ry });
    }
  let best = 0;
  let bestAngle = 0;
  for (let a = 0; a < Math.PI * 2; a += 0.15) {
    let sx = 0;
    let sy = 0;
    for (const r of resp) {
      let d = r.a - a;
      while (d < -Math.PI) d += Math.PI * 2;
      while (d > Math.PI) d -= Math.PI * 2;
      if (d >= -Math.PI / 6 && d < Math.PI / 6) {
        sx += r.x;
        sy += r.y;
      }
    }
    const m = sx * sx + sy * sy;
    if (m > best) {
      best = m;
      bestAngle = Math.atan2(sy, sx);
    }
  }
  return bestAngle;
}

/** 64-dimensional SURF descriptor: 4 x 4 subregions x (sum dx, sum dy, sum |dx|, sum |dy|). */
function descriptor(ii: Integral, kp: Keypoint) {
  const s = kp.scale;
  const co = Math.cos(kp.angle);
  const si = Math.sin(kp.angle);
  const desc = new Float32Array(64);
  const haar = Math.max(2, Math.round(2 * s));
  let k = 0;
  for (let u = 0; u < 4; u++) {
    for (let v = 0; v < 4; v++) {
      let sdx = 0;
      let sdy = 0;
      let adx = 0;
      let ady = 0;
      for (let a = 0; a < 5; a++)
        for (let b = 0; b < 5; b++) {
          const sx = (u * 5 + a - 10 + 0.5) * s;
          const sy = (v * 5 + b - 10 + 0.5) * s;
          const X = kp.x + co * sx - si * sy;
          const Y = kp.y + si * sx + co * sy;
          const gw = Math.exp(-(sx * sx + sy * sy) / (2 * (3.3 * s) * (3.3 * s)));
          const rx = ii.haarX(Y, X, haar);
          const ry = ii.haarY(Y, X, haar);
          const dx = gw * (co * rx + si * ry);
          const dy = gw * (-si * rx + co * ry);
          sdx += dx;
          sdy += dy;
          adx += Math.abs(dx);
          ady += Math.abs(dy);
        }
      desc[k++] = sdx;
      desc[k++] = sdy;
      desc[k++] = adx;
      desc[k++] = ady;
    }
  }
  let n = 0;
  for (let i = 0; i < 64; i++) n += desc[i] * desc[i];
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < 64; i++) desc[i] /= n;
  return desc;
}

/** Detect and describe SURF features; `upright` gives U-SURF. */
export function surf(g: Gray, hessianThreshold: number, upright: boolean): Feature[] {
  const { keypoints, ii } = detectSurf(g, hessianThreshold);
  return keypoints.map((kp) => {
    const angle = upright ? 0 : orientation(ii, kp);
    const k = { ...kp, angle };
    return { ...k, desc: descriptor(ii, k) };
  });
}

/** Brute-force nearest neighbour matching with Lowe's ratio test. */
export function matchFloat(a: { desc: Float32Array; laplacian?: number }[], b: { desc: Float32Array; laplacian?: number }[], ratio: number) {
  const matches: { i: number; j: number; d: number }[] = [];
  for (let i = 0; i < a.length; i++) {
    let best = Infinity;
    let second = Infinity;
    let bj = -1;
    const da = a[i].desc;
    for (let j = 0; j < b.length; j++) {
      if (a[i].laplacian !== undefined && a[i].laplacian !== b[j].laplacian) continue;
      const db = b[j].desc;
      let d = 0;
      for (let k = 0; k < da.length; k++) {
        const t = da[k] - db[k];
        d += t * t;
        if (d > second) break;
      }
      if (d < best) {
        second = best;
        best = d;
        bj = j;
      } else if (d < second) second = d;
    }
    if (bj >= 0 && Math.sqrt(best) < ratio * Math.sqrt(second)) matches.push({ i, j: bj, d: Math.sqrt(best) });
  }
  return matches;
}
