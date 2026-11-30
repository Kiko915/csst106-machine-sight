"""
Lab 6, Part 2: annotate the jeepney photos and build the YOLO dataset.

Annotation is model-assisted, like Roboflow's auto-label: a large pre-trained
COCO detector (YOLOv11x) proposes vehicle boxes, then every image is reviewed
by eye on numbered contact sheets. The review decides which proposals are
jeepneys, adds boxes the detector missed, and drops unusable photos. The
decisions are kept in review.json, so the labels can be rebuilt and checked.

  python python/tools/jeepney_dataset.py prelabel           # proposals.json
  python python/tools/jeepney_dataset.py sheets OUT_DIR     # numbered contact sheets for review
  python python/tools/jeepney_dataset.py grid IMAGE OUT     # one image with a coordinate grid
  python python/tools/jeepney_dataset.py build              # labels + train/val/test split + data.yaml
  python python/tools/jeepney_dataset.py check OUT_DIR      # draw the final labels for a last look

Dataset layout (as on the lab sheet):
  python/datasets/jeepney/
    images/{train,val,test}/  labels/{train,val,test}/  data.yaml
    raw/  sources.csv  proposals.json  review.json
"""
import json
import random
import shutil
import sys
import time
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1] / "datasets" / "jeepney"
RAW = ROOT / "raw"
COCO_VEHICLES = {2: "car", 5: "bus", 7: "truck"}
COLORS = {2: (46, 196, 255), 5: (255, 199, 46), 7: (255, 74, 46)}


def font(size):
    for name in ("arialbd.ttf", "arial.ttf", "DejaVuSans-Bold.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default()


def images():
    return sorted(RAW.glob("jeep_*.jpg"))


def prelabel():
    """Vehicle proposals from YOLOv11x (COCO): car, bus and truck, low threshold."""
    from ultralytics import YOLO

    model = YOLO("yolo11x.pt")
    path = ROOT / "proposals.json"
    out = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    # Incremental: only photos without proposals, and not one still being written
    files = [f for f in images() if f.name not in out and time.time() - f.stat().st_mtime > 10]
    for i, f in enumerate(files):
        r = model.predict(str(f), conf=0.15, iou=0.5, classes=list(COCO_VEHICLES), agnostic_nms=True,
                          imgsz=1024, verbose=False)[0]
        h, w = r.orig_shape
        out[f.name] = {
            "size": [w, h],
            "boxes": [
                [int(c), round(float(s), 3), *[round(float(v), 1) for v in xyxy]]
                for c, s, xyxy in zip(r.boxes.cls, r.boxes.conf, r.boxes.xyxy)
            ],
        }
        if i % 20 == 0:
            print(f"{i + 1}/{len(files)} {f.name}: {len(out[f.name]['boxes'])} proposals")
            path.write_text(json.dumps(out, indent=1), encoding="utf-8")
    path.write_text(json.dumps(out, indent=1), encoding="utf-8")
    print(f"{len(out)} photos have proposals")


def draw_boxes(img, boxes, scale, numbered=True, color=None, width=3):
    d = ImageDraw.Draw(img)
    f = font(18)
    for k, b in enumerate(boxes):
        cls, x1, y1, x2, y2 = b[0], *b[-4:]
        col = color or COLORS.get(cls, (124, 255, 74))
        d.rectangle([x1 * scale, y1 * scale, x2 * scale, y2 * scale], outline=col, width=width)
        if numbered:
            t = str(k)
            tx, ty = x1 * scale + 2, max(0, y1 * scale - 22)
            d.rectangle([tx - 2, ty, tx + 12 * len(t) + 6, ty + 22], fill=col)
            d.text((tx + 2, ty + 1), t, fill=(0, 0, 0), font=f)


def sheets(out_dir, per_sheet=9, cols=3, tile=620):
    """Contact sheets: each photo with its numbered proposals (red truck, yellow bus, blue car)."""
    props = json.loads((ROOT / "proposals.json").read_text(encoding="utf-8"))
    rpath = ROOT / "review.json"
    reviewed = json.loads(rpath.read_text(encoding="utf-8")) if rpath.exists() else {}
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("sheet_*.jpg"):
        old.unlink()
    names = [n for n in sorted(props) if n not in reviewed]  # only photos still to review
    for s in range(0, len(names), per_sheet):
        chunk = names[s:s + per_sheet]
        tiles = []
        for n in chunk:
            im = Image.open(RAW / n).convert("RGB")
            scale = tile / im.width
            im = im.resize((tile, round(im.height * scale)))
            draw_boxes(im, props[n]["boxes"], scale)
            tiles.append((n, im))
        th = max(t.height for _, t in tiles) + 30
        rows = (len(tiles) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * (tile + 10), rows * th), (30, 30, 30))
        d = ImageDraw.Draw(sheet)
        for k, (n, im) in enumerate(tiles):
            x, y = (k % cols) * (tile + 10), (k // cols) * th
            d.text((x + 4, y + 4), n.replace(".jpg", ""), fill=(255, 255, 255), font=font(20))
            sheet.paste(im, (x, y + 30))
        sheet.save(out / f"sheet_{s // per_sheet:02d}.jpg", quality=88)
    print(f"{(len(names) + per_sheet - 1) // per_sheet} sheets in {out}")


def grid(name, out):
    """One photo with a 10 x 10 grid labelled in normalized coordinates, for adding missed boxes."""
    props = json.loads((ROOT / "proposals.json").read_text(encoding="utf-8"))
    im = Image.open(RAW / name).convert("RGB")
    scale = 1200 / im.width
    im = im.resize((1200, round(im.height * scale)))
    draw_boxes(im, props[name]["boxes"], scale)
    d = ImageDraw.Draw(im)
    f = font(16)
    for k in range(1, 10):
        x, y = im.width * k / 10, im.height * k / 10
        d.line([x, 0, x, im.height], fill=(0, 255, 0), width=1)
        d.line([0, y, im.width, y], fill=(0, 255, 0), width=1)
        d.text((x + 2, 2), f".{k}", fill=(0, 255, 0), font=f)
        d.text((2, y + 2), f".{k}", fill=(0, 255, 0), font=f)
    im.save(out, quality=90)


def final_boxes(name, props, review):
    """Pixel boxes [x1, y1, x2, y2] for one image after review."""
    r = review.get(name, {})
    w, h = props[name]["size"]
    keep = r.get("keep", [])
    boxes = [props[name]["boxes"][k][-4:] for k in keep]
    boxes += [[x1 * w, y1 * h, x2 * w, y2 * h] for x1, y1, x2, y2 in r.get("add", [])]
    return boxes


def build(seed=106, val_frac=0.2, n_test=12):
    """YOLO labels and the train/val/test split. Test images are held out for Part 4."""
    props = json.loads((ROOT / "proposals.json").read_text(encoding="utf-8"))
    review = json.loads((ROOT / "review.json").read_text(encoding="utf-8"))
    usable = [n for n in sorted(props) if n in review and not review[n].get("drop")]
    # Photos of the same vehicle stay together, so no split sees a vehicle twice
    units = {}
    for n in usable:
        units.setdefault(review[n].get("same_vehicle_as", n), []).append(n)
    order = sorted(units)
    random.Random(seed).shuffle(order)
    split = {"test": [], "val": [], "train": []}
    n_val = round((len(usable) - n_test) * val_frac)
    for key in order:
        part = "test" if len(split["test"]) < n_test else "val" if len(split["val"]) < n_val else "train"
        split[part] += units[key]
    for part in ("train", "val", "test"):
        for sub in ("images", "labels"):
            d = ROOT / sub / part
            shutil.rmtree(d, ignore_errors=True)
            d.mkdir(parents=True)
    counts = {}
    for part, names in split.items():
        nbox = 0
        for n in names:
            w, h = props[n]["size"]
            lines = []
            for x1, y1, x2, y2 in final_boxes(n, props, review):
                x1, x2 = max(0, min(x1, x2)), min(w, max(x1, x2))
                y1, y2 = max(0, min(y1, y2)), min(h, max(y1, y2))
                # class_id x_center y_center width height, normalized 0..1
                lines.append(f"0 {(x1 + x2) / 2 / w:.6f} {(y1 + y2) / 2 / h:.6f} {(x2 - x1) / w:.6f} {(y2 - y1) / h:.6f}")
            nbox += len(lines)
            shutil.copy(RAW / n, ROOT / "images" / part / n)
            (ROOT / "labels" / part / n.replace(".jpg", ".txt")).write_text("\n".join(lines) + ("\n" if lines else ""))
        counts[part] = {"images": len(names), "jeepneys": nbox}
    (ROOT / "data.yaml").write_text(
        "# Lab 6 custom dataset: jeepneys, one class (COCO has none).\n"
        "# No 'path' key: Ultralytics then resolves the folders next to this file.\n"
        "train: images/train\n"
        "val: images/val\n"
        "test: images/test\n"
        "nc: 1\n"
        "names: ['jeepney']\n",
        encoding="utf-8",
    )
    (ROOT / "split.json").write_text(json.dumps({"counts": counts, **split}, indent=1), encoding="utf-8")
    print(json.dumps(counts))


def check(out_dir, per_sheet=12, cols=4, tile=460):
    """Contact sheets of the final labels (green), to confirm the dataset before training."""
    props = json.loads((ROOT / "proposals.json").read_text(encoding="utf-8"))
    review = json.loads((ROOT / "review.json").read_text(encoding="utf-8"))
    names = [n for n in sorted(props) if n in review and not review[n].get("drop")]
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    for s in range(0, len(names), per_sheet):
        chunk = names[s:s + per_sheet]
        tiles = []
        for n in chunk:
            im = Image.open(RAW / n).convert("RGB")
            scale = tile / im.width
            im = im.resize((tile, round(im.height * scale)))
            draw_boxes(im, [[0, *b] for b in final_boxes(n, props, review)], scale, numbered=False, color=(0, 255, 90))
            tiles.append((n, im))
        th = max(t.height for _, t in tiles) + 26
        rows = (len(tiles) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * (tile + 8), rows * th), (30, 30, 30))
        d = ImageDraw.Draw(sheet)
        for k, (n, im) in enumerate(tiles):
            x, y = (k % cols) * (tile + 8), (k // cols) * th
            d.text((x + 4, y + 3), n.replace(".jpg", ""), fill=(255, 255, 255), font=font(18))
            sheet.paste(im, (x, y + 26))
        sheet.save(out / f"check_{s // per_sheet:02d}.jpg", quality=85)


if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "prelabel":
        prelabel()
    elif cmd == "sheets":
        sheets(sys.argv[2])
    elif cmd == "grid":
        grid(sys.argv[2], sys.argv[3])
    elif cmd == "build":
        build()
    elif cmd == "check":
        check(sys.argv[2])
