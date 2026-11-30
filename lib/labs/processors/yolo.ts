import type { LabProcessor } from "../types";
import { getOrt, getSession } from "@/lib/cv/ort";
import { figure, tableImage, toCanvas, toImage } from "@/lib/cv/draw";

export const COCO = [
  "person", "bicycle", "car", "motorcycle", "airplane", "bus", "train", "truck", "boat", "traffic light",
  "fire hydrant", "stop sign", "parking meter", "bench", "bird", "cat", "dog", "horse", "sheep", "cow",
  "elephant", "bear", "zebra", "giraffe", "backpack", "umbrella", "handbag", "tie", "suitcase", "frisbee",
  "skis", "snowboard", "sports ball", "kite", "baseball bat", "baseball glove", "skateboard", "surfboard",
  "tennis racket", "bottle", "wine glass", "cup", "fork", "knife", "spoon", "bowl", "banana", "apple",
  "sandwich", "orange", "broccoli", "carrot", "hot dog", "pizza", "donut", "cake", "chair", "couch",
  "potted plant", "bed", "dining table", "toilet", "tv", "laptop", "mouse", "remote", "keyboard",
  "cell phone", "microwave", "oven", "toaster", "sink", "refrigerator", "book", "clock", "vase",
  "scissors", "teddy bear", "hair drier", "toothbrush",
];

const PALETTE = ["#ff4a2e", "#2ec4ff", "#7cff4a", "#ffc72e", "#c44aff", "#ff2e9a", "#2effc4", "#ff8a2e"];
const SIZE = 640;

type Det = { x: number; y: number; w: number; h: number; score: number; cls: number };

function iou(a: Det, b: Det) {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w);
  const y2 = Math.min(a.y + a.h, b.y + b.h);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  return inter / (a.w * a.h + b.w * b.h - inter || 1);
}

/** Class-aware non-maximum suppression, as in Ultralytics' default. */
function nms(dets: Det[], thr: number) {
  const out: Det[] = [];
  for (const d of [...dets].sort((a, b) => b.score - a.score)) {
    if (out.every((k) => k.cls !== d.cls || iou(k, d) <= thr)) out.push(d);
  }
  return out;
}

/** Letterbox to 640 x 640 with gray (114) padding, RGB, CHW, 0..1. */
function letterbox(img: ImageData) {
  const r = Math.min(SIZE / img.width, SIZE / img.height);
  const nw = Math.round(img.width * r);
  const nh = Math.round(img.height * r);
  const px = (SIZE - nw) / 2;
  const py = (SIZE - nh) / 2;
  const c = new OffscreenCanvas(SIZE, SIZE);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "rgb(114,114,114)";
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.drawImage(toCanvas(img), px, py, nw, nh);
  const data = ctx.getImageData(0, 0, SIZE, SIZE).data;
  const t = new Float32Array(3 * SIZE * SIZE);
  const plane = SIZE * SIZE;
  for (let p = 0, i = 0; p < plane; p++, i += 4) {
    t[p] = data[i] / 255;
    t[plane + p] = data[i + 1] / 255;
    t[2 * plane + p] = data[i + 2] / 255;
  }
  return { tensor: t, r, px, py };
}

/**
 * Lab 6: YOLOv11n object detection in the browser with ONNX Runtime Web.
 * A model trained on a custom dataset (Parts 2 to 4 of the sheet) can be
 * exported to ONNX and loaded through the module's model input.
 */
const yolo: LabProcessor = async (input, params, ctx) => {
  const conf = Number(params.conf);
  const iouThr = Number(params.iou);
  const custom = params.model === "custom" && ctx.assets.has("model");
  // The one-class model trained on the jeepney dataset in Parts 2 to 4
  const jeepney = params.model === "jeepney";
  const names = custom
    ? String(params.classes || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : jeepney
      ? ["jeepney"]
      : COCO;

  const ort = await getOrt();
  const { session, provider } = custom
    ? await getSession(`custom-${ctx.assets.get("model")!.byteLength}`, ctx.assets.get("model")!)
    : jeepney
      ? await getSession("yolo11n-jeepney", "/models/yolo11n-jeepney.onnx")
      : await getSession("yolo11n", "/models/yolo11n.onnx");
  const modelName = custom ? "Custom model" : jeepney ? "YOLOv11n jeepney" : "YOLOv11n";

  const t0 = performance.now();
  const { tensor, r, px, py } = letterbox(input);
  const t1 = performance.now();
  const feeds = { [session.inputNames[0]]: new ort.Tensor("float32", tensor, [1, 3, SIZE, SIZE]) };
  const result = await session.run(feeds);
  const out = result[session.outputNames[0]];
  const t2 = performance.now();

  const [, ch, n] = out.dims as number[];
  const nc = ch - 4;
  const o = out.data as Float32Array;
  const raw: Det[] = [];
  for (let i = 0; i < n; i++) {
    let best = 0;
    let cls = 0;
    for (let c = 0; c < nc; c++) {
      const s = o[(4 + c) * n + i];
      if (s > best) {
        best = s;
        cls = c;
      }
    }
    if (best < conf) continue;
    const cx = o[i];
    const cy = o[n + i];
    const w = o[2 * n + i];
    const h = o[3 * n + i];
    raw.push({ x: (cx - w / 2 - px) / r, y: (cy - h / 2 - py) / r, w: w / r, h: h / r, score: best, cls });
  }
  const dets = nms(raw, iouThr);
  const t3 = performance.now();

  const label = (c: number) => names[c] ?? `class ${c}`;
  const canvas = toCanvas(input);
  const g = canvas.getContext("2d")!;
  const lw = Math.max(2, Math.round(Math.max(input.width, input.height) / 320));
  g.lineWidth = lw;
  g.font = `600 ${Math.max(12, lw * 6)}px sans-serif`;
  for (const d of dets) {
    const color = PALETTE[d.cls % PALETTE.length];
    g.strokeStyle = color;
    g.strokeRect(d.x, d.y, d.w, d.h);
    const text = `${label(d.cls)} ${d.score.toFixed(2)}`;
    const tw = g.measureText(text).width + 8;
    const th = Math.max(16, lw * 8);
    const ty = d.y > th ? d.y - th : d.y;
    g.fillStyle = color;
    g.fillRect(d.x - lw / 2, ty, tw, th);
    g.fillStyle = "#121111";
    g.fillText(text, d.x + 4, ty + th - 5);
  }
  const annotated = toImage(canvas);

  const counts = new Map<string, number>();
  for (const d of dets) counts.set(label(d.cls), (counts.get(label(d.cls)) ?? 0) + 1);
  const countText = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v} ${k}`).join(", ") || "none";

  const table = tableImage(
    [
      ["#", "Class", "Confidence", "Box (x, y, w, h)"],
      ...dets.slice(0, 24).map((d, i) => [String(i + 1), label(d.cls), d.score.toFixed(2), `${d.x.toFixed(0)}, ${d.y.toFixed(0)}, ${d.w.toFixed(0)}, ${d.h.toFixed(0)}`]),
    ],
    { width: 600, title: `Detections (confidence >= ${conf}, IoU ${iouThr})`, colWidths: [40, 200, 120, 220] },
  );

  return {
    outputs: [
      { label: "Detections", image: annotated },
      { label: "Report figure", image: figure([{ title: "Input", image: input }, { title: `${modelName}: ${dets.length} detections`, image: annotated }], { panelWidth: 560 }) },
      { label: "Detection table", image: table },
    ],
    metrics: {
      Model: custom ? `custom (${nc} classes)` : jeepney ? "YOLOv11n, trained on jeepneys (1 class)" : "YOLOv11n, COCO (80 classes)",
      Provider: provider,
      Detections: dets.length,
      Objects: countText,
      "Candidates before NMS": raw.length,
      Preprocess: `${(t1 - t0).toFixed(0)} ms`,
      Inference: `${(t2 - t1).toFixed(0)} ms`,
      Postprocess: `${(t3 - t2).toFixed(1)} ms`,
    },
  };
};

export default yolo;
