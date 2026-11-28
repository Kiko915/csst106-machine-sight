/**
 * Drawing helpers for the CV worker, built on OffscreenCanvas.
 *
 * Report figures (side-by-side panels, histograms, line charts) use a white
 * background with dark text, like matplotlib, so they print well in the
 * hard-copy lab report. Overlays on photographs use the site accent.
 */

export const INK = "#1b1b1b";
export const AXIS = "#8a8a8a";
export const ACCENT = "#ff4a2e";
export const FONT = "sans-serif";

export function toCanvas(img: ImageData) {
  const c = new OffscreenCanvas(img.width, img.height);
  c.getContext("2d")!.putImageData(img, 0, 0);
  return c;
}

export function toImage(c: OffscreenCanvas): ImageData {
  return c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
}

export type Panel = { title: string; image: ImageData; caption?: string };

/**
 * A grid of titled panels on white, like plt.subplot. Each panel is scaled
 * to `panelWidth` keeping its aspect ratio.
 */
export function figure(panels: Panel[], opts: { cols?: number; panelWidth?: number; title?: string } = {}): ImageData {
  const cols = Math.min(opts.cols ?? panels.length, panels.length);
  const rows = Math.ceil(panels.length / cols);
  const pw = opts.panelWidth ?? 360;
  const pad = 18;
  const titleH = 26;
  const capH = panels.some((p) => p.caption) ? 20 : 0;
  const heights = panels.map((p) => Math.round((pw * p.image.height) / p.image.width));
  const rowH: number[] = [];
  for (let r = 0; r < rows; r++) rowH.push(Math.max(...heights.slice(r * cols, r * cols + cols)));
  const headH = opts.title ? 34 : 0;
  const W = pad + cols * (pw + pad);
  const H = headH + pad + rowH.reduce((a, b) => a + b + titleH + capH + pad, 0);
  const c = new OffscreenCanvas(W, H);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  ctx.imageSmoothingQuality = "high";
  if (opts.title) {
    ctx.fillStyle = INK;
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText(opts.title, pad, 26);
  }
  let y = headH + pad;
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const i = r * cols + k;
      const p = panels[i];
      if (!p) continue;
      const x = pad + k * (pw + pad);
      ctx.fillStyle = INK;
      ctx.font = `600 14px ${FONT}`;
      ctx.fillText(p.title, x, y + 16, pw);
      ctx.drawImage(toCanvas(p.image), x, y + titleH, pw, heights[i]);
      ctx.strokeStyle = "#d0d0d0";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + titleH + 0.5, pw - 1, heights[i] - 1);
      if (p.caption) {
        ctx.fillStyle = "#555";
        ctx.font = `12px ${FONT}`;
        ctx.fillText(p.caption, x, y + titleH + heights[i] + 15, pw);
      }
    }
    y += rowH[r] + titleH + capH + pad;
  }
  return toImage(c);
}

function axes(ctx: OffscreenCanvasRenderingContext2D, x0: number, y0: number, w: number, h: number) {
  ctx.strokeStyle = AXIS;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0 + 0.5, y0);
  ctx.lineTo(x0 + 0.5, y0 + h + 0.5);
  ctx.lineTo(x0 + w, y0 + h + 0.5);
  ctx.stroke();
}

/** Intensity histogram with an optional cumulative distribution line. */
export function histogramChart(
  hist: ArrayLike<number>,
  opts: { width?: number; height?: number; title?: string; color?: string; cdf?: boolean } = {},
): ImageData {
  const W = opts.width ?? 420;
  const H = opts.height ?? 240;
  const m = { l: 44, r: 14, t: opts.title ? 30 : 12, b: 34 };
  const c = new OffscreenCanvas(W, H);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);
  const pw = W - m.l - m.r;
  const ph = H - m.t - m.b;
  let max = 1;
  let total = 0;
  for (let i = 0; i < 256; i++) {
    max = Math.max(max, hist[i]);
    total += hist[i];
  }
  ctx.fillStyle = opts.color ?? "#4d4d4d";
  for (let i = 0; i < 256; i++) {
    const bh = (hist[i] / max) * ph;
    ctx.fillRect(m.l + (i / 256) * pw, m.t + ph - bh, Math.max(1, pw / 256), bh);
  }
  if (opts.cdf) {
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let acc = 0;
    for (let i = 0; i < 256; i++) {
      acc += hist[i];
      const px = m.l + ((i + 0.5) / 256) * pw;
      const py = m.t + ph - (acc / total) * ph;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  axes(ctx, m.l, m.t, pw, ph);
  ctx.fillStyle = INK;
  ctx.font = `11px ${FONT}`;
  for (const v of [0, 64, 128, 192, 255]) ctx.fillText(String(v), m.l + (v / 256) * pw - 6, H - m.b + 15);
  ctx.fillText("Intensity", m.l + pw / 2 - 22, H - 6);
  ctx.save();
  ctx.translate(12, m.t + ph / 2 + 18);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("Pixels", 0, 0);
  ctx.restore();
  if (opts.title) {
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(opts.title, m.l, 20);
  }
  return toImage(c);
}

/** A line chart, used for the cumulative explained variance plot. */
export function lineChart(
  ys: number[],
  opts: { width?: number; height?: number; title?: string; xLabel?: string; yLabel?: string; hLine?: number; vLine?: number; yMax?: number } = {},
): ImageData {
  const W = opts.width ?? 720;
  const H = opts.height ?? 400;
  const m = { l: 74, r: 22, t: opts.title ? 36 : 14, b: 48 };
  const c = new OffscreenCanvas(W, H);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);
  const pw = W - m.l - m.r;
  const ph = H - m.t - m.b;
  const yMax = opts.yMax ?? Math.max(...ys);
  const X = (i: number) => m.l + (i / Math.max(1, ys.length - 1)) * pw;
  const Y = (v: number) => m.t + ph - (v / yMax) * ph;
  ctx.strokeStyle = "#ececec";
  for (let k = 1; k <= 4; k++) {
    ctx.beginPath();
    ctx.moveTo(m.l, Y((yMax * k) / 4));
    ctx.lineTo(m.l + pw, Y((yMax * k) / 4));
    ctx.stroke();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ys.forEach((v, i) => (i === 0 ? ctx.moveTo(X(i), Y(v)) : ctx.lineTo(X(i), Y(v))));
  ctx.stroke();
  ctx.setLineDash([5, 4]);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = ACCENT;
  if (opts.hLine !== undefined) {
    ctx.beginPath();
    ctx.moveTo(m.l, Y(opts.hLine));
    ctx.lineTo(m.l + pw, Y(opts.hLine));
    ctx.stroke();
  }
  if (opts.vLine !== undefined) {
    ctx.beginPath();
    ctx.moveTo(X(opts.vLine), m.t);
    ctx.lineTo(X(opts.vLine), m.t + ph);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  axes(ctx, m.l, m.t, pw, ph);
  ctx.fillStyle = INK;
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = "right";
  for (let k = 0; k <= 4; k++) ctx.fillText(((yMax * k) / 4).toFixed(2), m.l - 8, Y((yMax * k) / 4) + 4);
  // Round x ticks (the x value of point i is i + 1)
  ctx.textAlign = "center";
  const n = ys.length;
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500].find((st) => n / st <= 6) ?? Math.ceil(n / 5);
  for (let v = 0; v <= n; v += step) ctx.fillText(String(v), X(Math.max(0, v - 1)), H - m.b + 18);
  if (opts.xLabel) ctx.fillText(opts.xLabel, m.l + pw / 2, H - 10);
  if (opts.yLabel) {
    ctx.save();
    ctx.translate(16, m.t + ph / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(opts.yLabel, 0, 0);
    ctx.restore();
  }
  ctx.textAlign = "left";
  if (opts.title) {
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText(opts.title, m.l, 22);
  }
  return toImage(c);
}

/** A two-column text table rendered as an image (for report figures). */
export function tableImage(rows: string[][], opts: { width?: number; title?: string; colWidths?: number[] } = {}): ImageData {
  const W = opts.width ?? 560;
  const rowH = 24;
  const headH = opts.title ? 32 : 8;
  const H = headH + rows.length * rowH + 12;
  const c = new OffscreenCanvas(W, H);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);
  const cw = opts.colWidths ?? rows[0].map(() => (W - 24) / rows[0].length);
  if (opts.title) {
    ctx.fillStyle = INK;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(opts.title, 12, 20);
  }
  rows.forEach((row, r) => {
    const y = headH + r * rowH;
    if (r === 0) {
      ctx.fillStyle = "#f1f1f1";
      ctx.fillRect(8, y, W - 16, rowH);
    }
    ctx.fillStyle = INK;
    ctx.font = `${r === 0 ? 600 : 400} 12px ${FONT}`;
    let x = 12;
    row.forEach((cell, k) => {
      ctx.fillText(cell, x, y + 16, cw[k] - 8);
      x += cw[k];
    });
    ctx.strokeStyle = "#e3e3e3";
    ctx.beginPath();
    ctx.moveTo(8, y + rowH + 0.5);
    ctx.lineTo(W - 8, y + rowH + 0.5);
    ctx.stroke();
  });
  return toImage(c);
}

/** Draw on top of an image and return the result. */
export function annotate(img: ImageData, paint: (ctx: OffscreenCanvasRenderingContext2D) => void): ImageData {
  const c = toCanvas(img);
  const ctx = c.getContext("2d")!;
  paint(ctx);
  return toImage(c);
}

export function label(ctx: OffscreenCanvasRenderingContext2D, text: string, x: number, y: number, bg = ACCENT, fg = "#121111") {
  ctx.font = `600 12px ${FONT}`;
  const w = ctx.measureText(text).width + 8;
  ctx.fillStyle = bg;
  ctx.fillRect(x, y - 16, w, 16);
  ctx.fillStyle = fg;
  ctx.fillText(text, x + 4, y - 4);
}
