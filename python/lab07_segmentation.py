"""
Lab 7: Segmentation. Four families of methods on the same image:

  Thresholding   Otsu's global threshold and adaptive (local) thresholding
  Region-based   region growing from a seed, and marker-based watershed
  Edge-based     Canny edges closed into contours
  Semantic       DeepLabV3 (torchvision, PASCAL VOC classes), optional

Run from the project root:
  python python/lab07_segmentation.py [image] [--semantic]
Figures are saved to python/outputs/lab07/.
"""
import argparse
from collections import deque
from pathlib import Path

import cv2
import matplotlib
import numpy as np

matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "python" / "outputs" / "lab07"
OUT.mkdir(parents=True, exist_ok=True)
parser = argparse.ArgumentParser()
parser.add_argument("image", nargs="?", default=str(ROOT / "public" / "samples" / "coins.jpg"))
parser.add_argument("--semantic", action="store_true", help="also run DeepLabV3 (needs torch and torchvision)")
parser.add_argument("--light-objects", action="store_true", help="objects are brighter than the background")
args = parser.parse_args()

img = cv2.imread(args.image)
if img is None:
    raise SystemExit(f"Could not read {args.image}")
scale = min(1.0, 960 / max(img.shape[:2]))
img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
h, w = img.shape[:2]
gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
blur = cv2.GaussianBlur(gray, (5, 5), 0)
inv = 0 if args.light_objects else cv2.THRESH_BINARY_INV  # dark objects become foreground

# Thresholding
T, otsu = cv2.threshold(blur, 0, 255, inv + cv2.THRESH_OTSU)
adaptive = cv2.adaptiveThreshold(gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, inv or cv2.THRESH_BINARY, 31, 2)
print(f"Otsu threshold T = {T:.0f}, foreground {np.count_nonzero(otsu) / otsu.size:.1%}")


def region_grow(gray, seed, tol):
    """Add 4-connected neighbours whose intensity is within tol of the seed's."""
    mask = np.zeros(gray.shape, np.uint8)
    ref = int(gray[seed[1], seed[0]])
    queue = deque([seed])
    mask[seed[1], seed[0]] = 255
    while queue:
        x, y = queue.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not mask[ny, nx] and abs(int(gray[ny, nx]) - ref) <= tol:
                mask[ny, nx] = 255
                queue.append((nx, ny))
    return mask


seed = (w // 2, h // 2)
grown = region_grow(blur, seed, 18)
print(f"Region grown from {seed}: {np.count_nonzero(grown)} px ({np.count_nonzero(grown) / grown.size:.1%})")

# Watershed: markers at local peaks of the distance transform, so touching
# objects of different sizes each get one
kernel = np.ones((3, 3), np.uint8)
opening = cv2.morphologyEx(otsu, cv2.MORPH_OPEN, kernel, iterations=2)
sure_bg = cv2.dilate(opening, kernel, iterations=3)
dist = cv2.distanceTransform(opening, cv2.DIST_L2, 5)
win = max(15, round(min(h, w) / 12)) | 1
local_max = cv2.dilate(dist, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (win, win)))
n_blobs, blobs, stats, _ = cv2.connectedComponentsWithStats(opening)
big = stats[blobs, cv2.CC_STAT_AREA] >= h * w / 1500  # ignore specks and printed text
sure_fg = ((dist >= 0.5 * local_max) & (dist >= 3) & (blobs > 0) & big).astype(np.uint8) * 255
unknown = cv2.subtract(sure_bg, sure_fg)
n_markers, markers = cv2.connectedComponents(sure_fg)
markers = markers + 1
markers[unknown == 255] = 0
markers = cv2.watershed(img, markers)
print(f"Watershed regions: {n_markers - 1}")
ws = img.copy()
rng = np.random.default_rng(0)
for m in range(2, n_markers + 1):
    ws[markers == m] = (0.4 * ws[markers == m] + 0.6 * rng.integers(60, 255, 3)).astype(np.uint8)
ws[markers == -1] = (46, 74, 255)

# Edge-based: Canny, close small gaps, keep closed contours of a useful size
edges = cv2.Canny(blur, 100, 200)
closed = cv2.morphologyEx(edges, cv2.MORPH_CLOSE, kernel, iterations=2)
contours, _ = cv2.findContours(closed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
contours = [c for c in contours if cv2.contourArea(c) >= h * w / 2000]
edge_vis = img.copy()
cv2.drawContours(edge_vis, contours, -1, (255, 196, 46), cv2.FILLED)
edge_vis = cv2.addWeighted(img, 0.55, edge_vis, 0.45, 0)
edge_vis[edges > 0] = 255
print(f"Closed contours: {len(contours)}")

overlay = lambda mask, color: np.where(mask[..., None] > 0, (0.45 * img + 0.55 * np.array(color)).astype(np.uint8), img)
panels = [
    ("Original", img),
    (f"Otsu threshold (T = {T:.0f})", cv2.cvtColor(otsu, cv2.COLOR_GRAY2BGR)),
    ("Adaptive (Gaussian, block 31, C 2)", cv2.cvtColor(adaptive, cv2.COLOR_GRAY2BGR)),
    ("Region growing (tolerance 18)", overlay(grown, (46, 74, 255))),
    (f"Watershed ({n_markers - 1} regions)", ws),
    (f"Edge-based: Canny + {len(contours)} contours", edge_vis),
]

if args.semantic:
    import torch
    import torchvision

    VOC = ["background", "aeroplane", "bicycle", "bird", "boat", "bottle", "bus", "car", "cat", "chair", "cow", "dining table", "dog", "horse", "motorbike", "person", "potted plant", "sheep", "sofa", "train", "tv monitor"]
    weights = torchvision.models.segmentation.DeepLabV3_MobileNet_V3_Large_Weights.DEFAULT
    net = torchvision.models.segmentation.deeplabv3_mobilenet_v3_large(weights=weights).eval()
    r = 520 / min(h, w)  # the preset resizes the shorter side to 520
    x = cv2.resize(cv2.cvtColor(img, cv2.COLOR_BGR2RGB), (round(w * r), round(h * r))).astype(np.float32) / 255
    x = (x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
    with torch.no_grad():
        labels = net(torch.from_numpy(x.transpose(2, 0, 1)[None].astype(np.float32)))["out"][0].argmax(0).numpy()
    classes, counts = np.unique(labels, return_counts=True)
    print("Semantic classes:", {VOC[c]: f"{n / labels.size:.1%}" for c, n in zip(classes, counts) if c})
    labels = cv2.resize(labels.astype(np.uint8), (w, h), interpolation=cv2.INTER_NEAREST)
    palette = np.random.default_rng(1).integers(40, 255, (21, 3)).astype(np.uint8)
    palette[0] = 0
    sem = np.where(labels[..., None] > 0, (0.4 * img + 0.6 * palette[labels]).astype(np.uint8), img)
    panels.append(("Semantic (DeepLabV3)", sem))

cols = 4 if len(panels) > 6 else 3
fig, axes = plt.subplots(int(np.ceil(len(panels) / cols)), cols, figsize=(5 * cols, 4.2 * int(np.ceil(len(panels) / cols))))
for ax in axes.flat:
    ax.axis("off")
for ax, (title, im) in zip(axes.flat, panels):
    ax.imshow(cv2.cvtColor(im, cv2.COLOR_BGR2RGB))
    ax.set_title(title)
fig.suptitle("Lab 7: segmentation techniques compared")
fig.tight_layout()
fig.savefig(OUT / f"lab07_{Path(args.image).stem}.png", dpi=110)
print(f"Saved figures to {OUT}")
