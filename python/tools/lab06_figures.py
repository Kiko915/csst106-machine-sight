"""
Lab 6, Parts 2 to 4: figures and metrics for the report, from the custom
jeepney dataset and the trained model. Written to public/results/lab06/.

  python python/tools/lab06_figures.py

Needs the dataset (python/datasets/jeepney), the training run
(python/runs/lab06/jeepney) and its test evaluation (lab06_yolo.py val).
"""
import csv
import json
import shutil
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from ultralytics import YOLO

PY = Path(__file__).resolve().parents[1]
ROOT = PY.parent
DATA = PY / "datasets" / "jeepney"
RUN = PY / "runs" / "lab06" / "jeepney"
OUT = ROOT / "public" / "results" / "lab06"
SAMPLES = ROOT / "public" / "samples"
GREEN = (0, 170, 80)
ORANGE = (255, 138, 46)
PALETTE = [(255, 74, 46), (46, 196, 255), (124, 220, 74), (255, 199, 46), (196, 74, 255), (255, 46, 154), (46, 220, 180), (255, 138, 46)]


def font(size, bold=True):
    for name in (("arialbd.ttf", "DejaVuSans-Bold.ttf") if bold else ("arial.ttf", "DejaVuSans.ttf")):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default()


def boxed(img, boxes):
    """Draw [(x1, y1, x2, y2, label, color)] on a copy of img, labels on filled tabs."""
    im = img.copy()
    d = ImageDraw.Draw(im)
    lw = max(2, round(max(im.size) / 320))
    f = font(max(13, lw * 6))
    for x1, y1, x2, y2, label, col in boxes:
        d.rectangle([x1, y1, x2, y2], outline=col, width=lw)
        if label:
            tw = d.textlength(label, font=f) + 8
            th = f.size + 6
            ty = y1 - th if y1 > th else y1
            d.rectangle([x1 - lw / 2, ty, x1 + tw, ty + th], fill=col)
            d.text((x1 + 4, ty + 2), label, fill=(18, 17, 17), font=f)
    return im


def panel_figure(panels, cols, cell_w, path):
    """White report figure: a bold title above each image, a thin gray frame."""
    pad, title_h = 18, 34
    cells = []
    for title, im in panels:
        s = cell_w / im.width
        cells.append((title, im.resize((cell_w, round(im.height * s)))))
    rows = (len(cells) + cols - 1) // cols
    cell_h = max(c.height for _, c in cells)
    W = pad + cols * (cell_w + pad)
    H = pad + rows * (title_h + cell_h + pad)
    fig = Image.new("RGB", (W, H), "white")
    d = ImageDraw.Draw(fig)
    for k, (title, im) in enumerate(cells):
        x = pad + (k % cols) * (cell_w + pad)
        y = pad + (k // cols) * (title_h + cell_h + pad)
        d.text((x, y + 6), title, fill=(20, 20, 20), font=font(17))
        fig.paste(im, (x, y + title_h))
        d.rectangle([x - 1, y + title_h - 1, x + im.width, y + title_h + im.height], outline=(200, 200, 200))
    fig.save(path, quality=90)
    print("wrote", path.relative_to(ROOT))


def labels(img_path):
    lab = DATA / "labels" / img_path.parent.name / (img_path.stem + ".txt")
    w, h = Image.open(img_path).size
    out = []
    for line in lab.read_text().split("\n"):
        if line.strip():
            _, cx, cy, bw, bh = map(float, line.split())
            out.append(((cx - bw / 2) * w, (cy - bh / 2) * h, (cx + bw / 2) * w, (cy + bh / 2) * h))
    return out


def predictions(model, path, conf=0.25):
    r = model.predict(str(path), conf=conf, verbose=False)[0]
    out = []
    for c, s, (x1, y1, x2, y2) in zip(r.boxes.cls.tolist(), r.boxes.conf.tolist(), r.boxes.xyxy.tolist()):
        out.append((x1, y1, x2, y2, f"{r.names[int(c)]} {s:.2f}", int(c)))
    return out, r.speed["inference"]


def credits(names):
    """'jeep_0012: Author (License)' for the photos shown in a figure, from sources.csv."""
    rows = {r["file"]: r for r in csv.DictReader(open(DATA / "sources.csv", encoding="utf-8"))}
    return [f"{n.removesuffix('.jpg')}: {rows[n]['author'] or 'unknown author'} ({rows[n]['license']})" for n in names]


def iou(a, b):
    ix = max(0, min(a[2], b[2]) - max(a[0], b[0]))
    iy = max(0, min(a[3], b[3]) - max(a[1], b[1]))
    inter = ix * iy
    return inter / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter or 1)


def match(preds, gts, thr=0.5):
    """Greedy one-to-one matching at IoU 0.5: true positives, false positives, missed jeepneys."""
    used, tp = set(), 0
    for p in sorted(preds, key=lambda d: -float(d[4].split()[-1])):
        best = max(((iou(p, g), k) for k, g in enumerate(gts) if k not in used), default=(0, None))
        if best[0] >= thr:
            used.add(best[1])
            tp += 1
    return tp, len(preds) - tp, len(gts) - tp


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    split = json.loads((DATA / "split.json").read_text())
    summary = {"credits": {}}

    # Figure: annotated training samples (Part 2): single jeepneys and crowded scenes
    counts = {n: len(labels(DATA / "images" / "train" / n)) for n in split["train"]}
    picks = [n for n in split["train"] if counts[n] == 1][:3]
    for want in (2, 3):
        picks.append(next(n for n in split["train"] if counts[n] == want))
    picks.append(next(n for n in split["train"] if counts[n] >= 5))
    panels = []
    for n in picks:
        bxs = labels(DATA / "images" / "train" / n)
        panels.append((f"{n.removesuffix('.jpg')}: {len(bxs)} jeepney{'s' if len(bxs) != 1 else ''}",
                       boxed(Image.open(DATA / "images" / "train" / n).convert("RGB"), [(*b, "jeepney", GREEN) for b in bxs])))
    panel_figure(panels, 3, 520, OUT / "dataset-samples.jpg")
    summary["credits"]["dataset-samples"] = credits(picks)

    # Training curves from Ultralytics (Part 3)
    shutil.copy(RUN / "results.png", OUT / "train-results.png")

    best = YOLO(str(RUN / "weights" / "best.pt"))
    coco = YOLO("yolo11n.pt")

    # Figure: the 12 held-out test photos, labels (gray) and the trained model (orange) (Part 4)
    panels, per_image, totals = [], {}, [0, 0, 0]
    for n in split["test"]:
        p = DATA / "images" / "test" / n
        img = Image.open(p).convert("RGB")
        gts = labels(p)
        pr, _ = predictions(best, p)
        tp, fp, fn = match(pr, gts)
        totals = [totals[0] + tp, totals[1] + fp, totals[2] + fn]
        per_image[n] = {"labelled": len(gts), "found": len(pr), "tp": tp, "fp": fp, "missed": fn,
                        "scores": [lab.split()[-1] for *_, lab, _ in pr]}
        drawn = boxed(boxed(img, [(*g, None, (150, 150, 150)) for g in gts]),
                      [(x1, y1, x2, y2, lab, ORANGE) for x1, y1, x2, y2, lab, _ in pr])
        panels.append((f"{n.removesuffix('.jpg')}: {tp}/{len(gts)} found" + (f", {fp} extra" if fp else ""), drawn))
    panel_figure(panels, 4, 420, OUT / "test-predictions.jpg")
    summary["test"] = {"per_image": per_image, "tp": totals[0], "fp": totals[1], "missed": totals[2]}
    summary["credits"]["test-predictions"] = credits(split["test"])

    # The site's sample photos (never in the dataset) through COCO YOLOv11n and the jeepney model
    summary["samples"] = {}
    for name, title in (("street-quezon-city.jpg", "Street, Quezon City"), ("crosswalk.jpg", "Crosswalk"),
                        ("pedestrians.jpg", "Pedestrians"), ("night-traffic.jpg", "Night traffic")):
        p = SAMPLES / name
        img = Image.open(p).convert("RGB")
        cp, _ = predictions(coco, p)
        jp, ms = predictions(best, p)
        summary["samples"][title] = {"coco": [lab for *_, lab, _ in cp], "jeepney": [lab for *_, lab, _ in jp],
                                     "inference_ms": round(ms, 1)}
        if name in ("street-quezon-city.jpg", "crosswalk.jpg"):
            cfig = boxed(img, [(x1, y1, x2, y2, lab, PALETTE[c % 8]) for x1, y1, x2, y2, lab, c in cp])
            jfig = boxed(img, [(x1, y1, x2, y2, lab, ORANGE) for x1, y1, x2, y2, lab, _ in jp])
            panel_figure([(f"COCO YOLOv11n: {len(cp)} detections", cfig),
                          (f"YOLOv11n trained on jeepneys: {len(jp)} detections", jfig)],
                         2, 560, OUT / f"{name.removesuffix('.jpg').split('-')[0]}-coco-vs-jeepney.jpg")
    (OUT / "custom-runs.json").write_text(json.dumps(summary, indent=1, ensure_ascii=False), encoding="utf-8")
    print(json.dumps({k: v for k, v in summary.items() if k != "credits"}, indent=1, ensure_ascii=False))


if __name__ == "__main__":
    main()
