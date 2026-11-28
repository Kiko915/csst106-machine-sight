/**
 * SIFT (Scale-Invariant Feature Transform), implemented from Lowe (2004)
 * with OpenCV's default parameters: the image doubled before the first
 * octave, 3 layers per octave, sigma 1.6, contrast threshold 0.04, edge
 * threshold 10. (The OpenCV.js build used here
 * does not include SIFT, so it is written out for the Lab 4 comparison.)
 */

import { gaussianKernel, separable, type Gray } from "./ops";
import type { Feature } from "./surf";

type Img = { w: number; h: number; d: Float32Array };

const LAYERS = 3;
const SIGMA = 1.6;
const CONTRAST = 0.04;
const EDGE = 10;

function blur(img: Img, sigma: number): Img {
  const ksize = Math.max(3, Math.round(sigma * 6) | 1);
  const k = gaussianKernel(ksize, sigma);
  return separable(img, k, k);
}

/** Bilinear 2x upsampling, as OpenCV does for its first octave. */
function double(img: Img): Img {
  const w = img.w * 2;
  const h = img.h * 2;
  const d = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const sy = Math.max(0, (y + 0.5) / 2 - 0.5);
    const y0 = Math.min(img.h - 1, Math.floor(sy));
    const y1 = Math.min(img.h - 1, y0 + 1);
    const fy = sy - y0;
    for (let x = 0; x < w; x++) {
      const sx = Math.max(0, (x + 0.5) / 2 - 0.5);
      const x0 = Math.min(img.w - 1, Math.floor(sx));
      const x1 = Math.min(img.w - 1, x0 + 1);
      const fx = sx - x0;
      const top = img.d[y0 * img.w + x0] * (1 - fx) + img.d[y0 * img.w + x1] * fx;
      const bot = img.d[y1 * img.w + x0] * (1 - fx) + img.d[y1 * img.w + x1] * fx;
      d[y * w + x] = top * (1 - fy) + bot * fy;
    }
  }
  return { w, h, d };
}

function halve(img: Img): Img {
  const w = Math.floor(img.w / 2);
  const h = Math.floor(img.h / 2);
  const d = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = img.d[2 * y * img.w + 2 * x];
  return { w, h, d };
}

export function sift(g: Gray): Feature[] {
  // Base image in 0..1, doubled (so octave -1 exists, as in OpenCV) and
  // blurred to SIGMA assuming the input blur of 0.5 becomes 1.0
  let base: Img = double({ w: g.w, h: g.h, d: Float32Array.from(g.d, (v) => v / 255) });
  base = blur(base, Math.sqrt(SIGMA * SIGMA - 1));

  // OpenCV: round(log2(min side of the doubled image) - 2)
  const octaves = Math.max(1, Math.round(Math.log2(Math.min(base.w, base.h)) - 2));
  const k = Math.pow(2, 1 / LAYERS);
  const sig = [SIGMA];
  for (let i = 1; i < LAYERS + 3; i++) {
    const prev = SIGMA * Math.pow(k, i - 1);
    sig.push(Math.sqrt(prev * k * (prev * k) - prev * prev));
  }

  const features: Feature[] = [];
  let octBase = base;
  for (let o = 0; o < octaves; o++) {
    const gauss: Img[] = [octBase];
    for (let i = 1; i < LAYERS + 3; i++) gauss.push(blur(gauss[i - 1], sig[i]));
    const dog: Img[] = [];
    for (let i = 0; i < LAYERS + 2; i++) {
      const d = new Float32Array(octBase.w * octBase.h);
      for (let p = 0; p < d.length; p++) d[p] = gauss[i + 1].d[p] - gauss[i].d[p];
      dog.push({ w: octBase.w, h: octBase.h, d });
    }
    const { w, h } = octBase;
    const pre = (0.5 * CONTRAST) / LAYERS;

    for (let s = 1; s <= LAYERS; s++) {
      for (let y = BORDER; y < h - BORDER; y++) {
        for (let x = BORDER; x < w - BORDER; x++) {
          const v = dog[s].d[y * w + x];
          if (Math.abs(v) < pre) continue;
          let isExt = true;
          for (let ds = -1; ds <= 1 && isExt; ds++) {
            const D = dog[s + ds].d;
            for (let dy = -1; dy <= 1 && isExt; dy++)
              for (let dx = -1; dx <= 1; dx++) {
                if (!ds && !dy && !dx) continue;
                const n = D[(y + dy) * w + x + dx];
                if ((v > 0 && n >= v) || (v < 0 && n <= v)) {
                  isExt = false;
                  break;
                }
              }
          }
          if (!isExt) continue;

          const kp = refine(dog, s, x, y, w, h);
          if (!kp) continue;
          const sc = SIGMA * Math.pow(2, (kp.s + kp.os) / LAYERS);
          const L = gauss[kp.s];
          const f = Math.pow(2, o - 1);
          for (const angle of orientations(L, kp.x, kp.y, sc)) {
            features.push({
              x: (kp.x + kp.ox) * f,
              y: (kp.y + kp.oy) * f,
              scale: sc * f,
              angle,
              response: Math.abs(kp.contrast),
              laplacian: 1,
              desc: describe(L, kp.x, kp.y, sc, angle),
            });
          }
        }
      }
    }
    octBase = halve(gauss[LAYERS]);
    if (octBase.w < 16 || octBase.h < 16) break;
  }
  return features;
}

const BORDER = 5;

/**
 * OpenCV's adjustLocalExtrema: fit a 3D quadratic in (x, y, scale), move to
 * the neighbouring sample while the offset exceeds half a pixel (at most 5
 * times), then reject low-contrast and edge-like points.
 */
function refine(dog: Img[], s0: number, x0: number, y0: number, w: number, h: number) {
  let x = x0;
  let y = y0;
  let s = s0;
  let ox = 0;
  let oy = 0;
  let os = 0;
  let converged = false;
  let g = [0, 0, 0];
  let H = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let it = 0; it < 5; it++) {
    const D = (ds: number, dy: number, dx: number) => dog[s + ds].d[(y + dy) * w + x + dx];
    const v = D(0, 0, 0);
    g = [(D(0, 0, 1) - D(0, 0, -1)) / 2, (D(0, 1, 0) - D(0, -1, 0)) / 2, (D(1, 0, 0) - D(-1, 0, 0)) / 2];
    const dxx = D(0, 0, 1) + D(0, 0, -1) - 2 * v;
    const dyy = D(0, 1, 0) + D(0, -1, 0) - 2 * v;
    const dss = D(1, 0, 0) + D(-1, 0, 0) - 2 * v;
    const dxy = (D(0, 1, 1) - D(0, 1, -1) - D(0, -1, 1) + D(0, -1, -1)) / 4;
    const dxs = (D(1, 0, 1) - D(1, 0, -1) - D(-1, 0, 1) + D(-1, 0, -1)) / 4;
    const dys = (D(1, 1, 0) - D(1, -1, 0) - D(-1, 1, 0) + D(-1, -1, 0)) / 4;
    H = [dxx, dxy, dxs, dxy, dyy, dys, dxs, dys, dss];
    const o = solve3(H, [-g[0], -g[1], -g[2]]);
    if (!o) return null;
    [ox, oy, os] = o;
    if (Math.abs(ox) < 0.5 && Math.abs(oy) < 0.5 && Math.abs(os) < 0.5) {
      converged = true;
      break;
    }
    if (Math.abs(ox) > 1e6 || Math.abs(oy) > 1e6 || Math.abs(os) > 1e6) return null;
    x += Math.round(ox);
    y += Math.round(oy);
    s += Math.round(os);
    if (s < 1 || s > LAYERS || x < BORDER || x >= w - BORDER || y < BORDER || y >= h - BORDER) return null;
  }
  if (!converged) return null;
  const v = dog[s].d[y * w + x];
  const contrast = v + 0.5 * (g[0] * ox + g[1] * oy + g[2] * os);
  if (Math.abs(contrast) * LAYERS < CONTRAST) return null;
  const [dxx, dxy, , , dyy] = H;
  const tr = dxx + dyy;
  const det = dxx * dyy - dxy * dxy;
  if (det <= 0 || tr * tr * EDGE >= (EDGE + 1) * (EDGE + 1) * det) return null;
  return { x, y, s, ox, oy, os, contrast };
}

/** Solve the 3 x 3 system A x = b (row-major A) by Cramer's rule. */
function solve3(A: number[], b: number[]) {
  const [a, bb, c, d, e, f, g, h, i] = A;
  const det = a * (e * i - f * h) - bb * (d * i - f * g) + c * (d * h - e * g);
  if (Math.abs(det) < 1e-12) return null;
  return [
    (b[0] * (e * i - f * h) - bb * (b[1] * i - f * b[2]) + c * (b[1] * h - e * b[2])) / det,
    (a * (b[1] * i - f * b[2]) - b[0] * (d * i - f * g) + c * (d * b[2] - b[1] * g)) / det,
    (a * (e * b[2] - b[1] * h) - bb * (d * b[2] - b[1] * g) + b[0] * (d * h - e * g)) / det,
  ];
}

function grad(L: Img, x: number, y: number) {
  const dx = L.d[y * L.w + x + 1] - L.d[y * L.w + x - 1];
  const dy = L.d[(y + 1) * L.w + x] - L.d[(y - 1) * L.w + x];
  return { m: Math.hypot(dx, dy), a: Math.atan2(dy, dx) };
}

/** 36-bin orientation histogram; peaks within 80% of the max become keypoints. */
function orientations(L: Img, x: number, y: number, scale: number) {
  const sigma = 1.5 * scale;
  const r = Math.round(3 * sigma);
  const hist = new Float32Array(36);
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const px = x + dx;
      const py = y + dy;
      if (px < 1 || py < 1 || px >= L.w - 1 || py >= L.h - 1) continue;
      const { m, a } = grad(L, px, py);
      const wgt = Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma));
      const bin = Math.floor(((a + Math.PI) / (2 * Math.PI)) * 36) % 36;
      hist[bin] += wgt * m;
    }
  const smooth = new Float32Array(36);
  for (let i = 0; i < 36; i++) smooth[i] = (hist[(i + 35) % 36] + 2 * hist[i] + hist[(i + 1) % 36]) / 4;
  const max = Math.max(...smooth);
  const out: number[] = [];
  for (let i = 0; i < 36; i++) {
    const l = smooth[(i + 35) % 36];
    const c = smooth[i];
    const rr = smooth[(i + 1) % 36];
    if (c > l && c > rr && c >= 0.8 * max) {
      const off = (0.5 * (l - rr)) / (l - 2 * c + rr);
      out.push(((i + 0.5 + off) / 36) * 2 * Math.PI - Math.PI);
    }
  }
  return out.length ? out : [0];
}

/** 128-D descriptor: 4 x 4 cells x 8 orientation bins over a rotated window. */
function describe(L: Img, x: number, y: number, scale: number, angle: number) {
  const desc = new Float32Array(128);
  const cell = 3 * scale;
  const r = Math.round(cell * Math.SQRT2 * 2.5);
  const co = Math.cos(angle);
  const si = Math.sin(angle);
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const px = x + dx;
      const py = y + dy;
      if (px < 1 || py < 1 || px >= L.w - 1 || py >= L.h - 1) continue;
      const rx = (co * dx + si * dy) / cell;
      const ry = (-si * dx + co * dy) / cell;
      const cx = rx + 2 - 0.5;
      const cy = ry + 2 - 0.5;
      if (cx <= -1 || cx >= 4 || cy <= -1 || cy >= 4) continue;
      const { m, a } = grad(L, px, py);
      const wgt = Math.exp(-(rx * rx + ry * ry) / 8) * m;
      let ang = a - angle;
      while (ang < 0) ang += 2 * Math.PI;
      while (ang >= 2 * Math.PI) ang -= 2 * Math.PI;
      const bo = (ang / (2 * Math.PI)) * 8;
      const x0 = Math.floor(cx);
      const y0 = Math.floor(cy);
      const o0 = Math.floor(bo);
      const fx = cx - x0;
      const fy = cy - y0;
      const fo = bo - o0;
      for (let iy = 0; iy <= 1; iy++) {
        const yy = y0 + iy;
        if (yy < 0 || yy > 3) continue;
        const wy = iy ? fy : 1 - fy;
        for (let ix = 0; ix <= 1; ix++) {
          const xx = x0 + ix;
          if (xx < 0 || xx > 3) continue;
          const wx = ix ? fx : 1 - fx;
          for (let io = 0; io <= 1; io++) {
            const oo = (o0 + io) % 8;
            const wo = io ? fo : 1 - fo;
            desc[(yy * 4 + xx) * 8 + oo] += wgt * wy * wx * wo;
          }
        }
      }
    }
  const norm = () => {
    let n = 0;
    for (let i = 0; i < 128; i++) n += desc[i] * desc[i];
    n = Math.sqrt(n) || 1;
    for (let i = 0; i < 128; i++) desc[i] /= n;
  };
  norm();
  for (let i = 0; i < 128; i++) desc[i] = Math.min(desc[i], 0.2);
  norm();
  return desc;
}
