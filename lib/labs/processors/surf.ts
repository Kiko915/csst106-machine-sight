import type { LabProcessor } from "../types";
import { resize, toGray } from "@/lib/cv/ops";
import { detectSurf, matchFloat, surf, type Feature } from "@/lib/cv/surf";
import { sift } from "@/lib/cv/sift";
import { getCv, type CV } from "@/lib/cv/opencv";
import { figure, tableImage, toCanvas, toImage } from "@/lib/cv/draw";

type Pt = { x: number; y: number; scale: number; angle: number };
type Match = { i: number; j: number };

const WORK = 640;

/** The second image: the input rotated about its center and scaled. */
function transformed(img: ImageData, angleDeg: number, s: number) {
  const c = new OffscreenCanvas(img.width, img.height);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, c.width, c.height);
  const cx = img.width / 2;
  const cy = img.height / 2;
  const a = (angleDeg * Math.PI) / 180;
  ctx.translate(cx, cy);
  ctx.rotate(a);
  ctx.scale(s, s);
  ctx.translate(-cx, -cy);
  ctx.drawImage(toCanvas(img), 0, 0);
  const map = (x: number, y: number) => ({
    x: cx + s * (Math.cos(a) * (x - cx) - Math.sin(a) * (y - cy)),
    y: cy + s * (Math.sin(a) * (x - cx) + Math.cos(a) * (y - cy)),
  });
  return { image: toImage(c), map };
}

function drawKeypoints(img: ImageData, pts: Pt[], color: string) {
  const c = toCanvas(img);
  const ctx = c.getContext("2d")!;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  for (const p of pts) {
    const r = Math.max(3, p.scale * 2.5);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(p.angle) * r, p.y + Math.sin(p.angle) * r);
    ctx.stroke();
  }
  return toImage(c);
}

function drawMatches(a: ImageData, b: ImageData, pa: Pt[], pb: Pt[], matches: (Match & { ok: boolean })[], limit = 160) {
  const c = new OffscreenCanvas(a.width + b.width, Math.max(a.height, b.height));
  const ctx = c.getContext("2d")!;
  ctx.drawImage(toCanvas(a), 0, 0);
  ctx.drawImage(toCanvas(b), a.width, 0);
  ctx.lineWidth = 1;
  for (const m of matches.slice(0, limit)) {
    const p = pa[m.i];
    const q = pb[m.j];
    ctx.strokeStyle = m.ok ? "rgba(70, 220, 110, 0.85)" : "rgba(255, 74, 46, 0.85)";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x + a.width, q.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    ctx.arc(q.x + a.width, q.y, 2.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  return toImage(c);
}

function orb(cv: CV, img: ImageData) {
  const src = cv.matFromImageData(img);
  const gray = new cv.Mat();
  cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
  const detector = new cv.ORB();
  const kp = new cv.KeyPointVector();
  const des = new cv.Mat();
  const mask = new cv.Mat();
  detector.detectAndCompute(gray, mask, kp, des);
  const pts: Pt[] = [];
  for (let i = 0; i < kp.size(); i++) {
    const k = kp.get(i);
    pts.push({ x: k.pt.x, y: k.pt.y, scale: k.size / 6, angle: (k.angle * Math.PI) / 180 });
  }
  src.delete();
  gray.delete();
  mask.delete();
  kp.delete();
  detector.delete();
  return { pts, des };
}

function matchOrb(cv: CV, d1: CV, d2: CV, ratio: number): Match[] {
  const out: Match[] = [];
  if (d1.rows === 0 || d2.rows === 0) return out;
  const bf = new cv.BFMatcher(cv.NORM_HAMMING, false);
  const knn = new cv.DMatchVectorVector();
  bf.knnMatch(d1, d2, knn, 2);
  for (let i = 0; i < knn.size(); i++) {
    const pair = knn.get(i);
    if (pair.size() >= 2) {
      const m = pair.get(0);
      const n = pair.get(1);
      if (m.distance < ratio * n.distance) out.push({ i: m.queryIdx, j: m.trainIdx });
    }
    pair.delete();
  }
  knn.delete();
  bf.delete();
  return out;
}

/**
 * Lab 4: SURF feature detection and matching, compared with U-SURF, SIFT
 * and ORB. The second image is a rotated and scaled copy of the first, so
 * each match can be checked against the known transform.
 */
const surfLab: LabProcessor = async (input, params) => {
  const threshold = Number(params.hessian);
  const ratio = Number(params.ratio);
  const angle = Number(params.angle);
  const scale = Number(params.scale);

  const k = Math.min(1, WORK / Math.max(input.width, input.height));
  const img1 = k < 1 ? resize(input, input.width * k, input.height * k, "bilinear") : input;
  const { image: img2, map } = transformed(img1, angle, scale);
  const g1 = toGray(img1);
  const g2 = toGray(img2);
  const tol = 5;

  const score = (pa: Pt[], pb: Pt[], ms: Match[]) =>
    ms.map((m) => {
      const e = map(pa[m.i].x, pa[m.i].y);
      return { ...m, ok: Math.hypot(e.x - pb[m.j].x, e.y - pb[m.j].y) < tol };
    });

  type Row = { name: string; k1: number; k2: number; matches: number; correct: number; ms: number; vis: ImageData; kps: ImageData };
  const rows: Row[] = [];

  const runFloat = (name: string, detect: (g: typeof g1) => Feature[], color: string, useLap: boolean) => {
    const t0 = performance.now();
    const f1 = detect(g1);
    const f2 = detect(g2);
    const ms = matchFloat(useLap ? f1 : f1.map((f) => ({ desc: f.desc })), useLap ? f2 : f2.map((f) => ({ desc: f.desc })), ratio);
    const t = performance.now() - t0;
    const scored = score(f1, f2, ms).sort((a, b) => Number(b.ok) - Number(a.ok));
    rows.push({
      name,
      k1: f1.length,
      k2: f2.length,
      matches: ms.length,
      correct: scored.filter((m) => m.ok).length,
      ms: t,
      vis: drawMatches(img1, img2, f1, f2, scored),
      kps: drawKeypoints(img1, f1, color),
    });
  };

  runFloat("SURF", (g) => surf(g, threshold, false), "#3a6bff", true);
  runFloat("U-SURF", (g) => surf(g, threshold, true), "#3a6bff", true);
  if (params.compare !== false) {
    runFloat("SIFT", (g) => sift(g), "#00b36b", false);
    const cv = await getCv();
    const t0 = performance.now();
    const o1 = orb(cv, img1);
    const o2 = orb(cv, img2);
    const ms = matchOrb(cv, o1.des, o2.des, ratio);
    const t = performance.now() - t0;
    o1.des.delete();
    o2.des.delete();
    const scored = score(o1.pts, o2.pts, ms).sort((a, b) => Number(b.ok) - Number(a.ok));
    rows.push({
      name: "ORB",
      k1: o1.pts.length,
      k2: o2.pts.length,
      matches: ms.length,
      correct: scored.filter((m) => m.ok).length,
      ms: t,
      vis: drawMatches(img1, img2, o1.pts, o2.pts, scored),
      kps: drawKeypoints(img1, o1.pts, "#e0a000"),
    });
  }

  // Hessian threshold sweep for the keypoint count question
  const sweep = [100, 400, 1000].map((th) => {
    const { keypoints } = detectSurf(g1, th);
    return { th, n: keypoints.length, img: drawKeypoints(img1, keypoints, "#3a6bff") };
  });

  const pct = (r: Row) => (r.matches ? `${((r.correct / r.matches) * 100).toFixed(0)}%` : "n/a");
  const table = tableImage(
    [
      ["Method", "Keypoints (img 1 / img 2)", "Matches", "Correct", "Time (ms)"],
      ...rows.map((r) => [r.name, `${r.k1} / ${r.k2}`, String(r.matches), `${r.correct} (${pct(r)})`, r.ms.toFixed(0)]),
    ],
    { width: 640, title: `Second image rotated ${angle} deg, scaled x${scale}; ratio test ${ratio}`, colWidths: [90, 190, 90, 140, 110] },
  );

  const surfRow = rows[0];
  const shown = params.upright ? rows[1] : rows[0];
  const keypointFig = figure(
    [
      { title: `${shown.name} keypoints (Hessian ${threshold})`, image: shown.kps, caption: `${shown.k1} keypoints` },
    ],
    { panelWidth: 640 },
  );

  return {
    outputs: [
      { label: `${shown.name} keypoints`, image: keypointFig },
      { label: `${shown.name} matches`, image: shown.vis },
      ...rows.filter((r) => r !== shown).map((r) => ({ label: `${r.name} matches`, image: r.vis })),
      { label: "Comparison table", image: table },
      {
        label: "Hessian threshold sweep",
        image: figure(
          sweep.map((s) => ({ title: `Threshold ${s.th}`, image: s.img, caption: `${s.n} keypoints` })),
          { panelWidth: 400, title: "Effect of the Hessian threshold on SURF keypoints" },
        ),
      },
    ],
    metrics: {
      "SURF keypoints @100": sweep[0].n,
      "SURF keypoints @400": sweep[1].n,
      "SURF keypoints @1000": sweep[2].n,
      ...Object.fromEntries(
        rows.flatMap((r) => [
          [`${r.name} matches`, `${r.matches} (${pct(r)} correct)`],
          [`${r.name} time`, `${r.ms.toFixed(0)} ms`],
        ]),
      ),
      "Work size": `${img1.width} x ${img1.height}`,
      "SURF descriptor": `${surfRow.k1 ? 64 : 0}-D`,
    },
  };
};

export default surfLab;
