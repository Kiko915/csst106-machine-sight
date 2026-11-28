"""
Lab 2: Edge Detection. Sobel and Canny on the same image, displayed side by
side, plus the effect of the Canny thresholds and the blur kernel size.

Run from the project root:  python python/lab02_edge_detection.py [image]
Figures are saved to python/outputs/lab02/.
"""
import sys
from pathlib import Path

import cv2
import matplotlib
import numpy as np

matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "python" / "outputs" / "lab02"
OUT.mkdir(parents=True, exist_ok=True)
path = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "public" / "samples" / "street-quezon-city.jpg"

img = cv2.imread(str(path))
if img is None:
    raise SystemExit(f"Could not read {path}")
scale = min(1.0, 960 / max(img.shape[:2]))
img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)


def sobel_edges(gray, ksize=3):
    """Gradient magnitude from the Sobel x and y derivatives."""
    blur = cv2.GaussianBlur(gray, (ksize, ksize), 0)
    gx = cv2.Sobel(blur, cv2.CV_64F, 1, 0, ksize=3)
    gy = cv2.Sobel(blur, cv2.CV_64F, 0, 1, ksize=3)
    return gx, gy, cv2.magnitude(gx, gy)


def canny_edges(gray, low=100, high=200, ksize=3):
    """Gaussian blur, then Canny: gradient, non-maximum suppression, hysteresis."""
    blur = cv2.GaussianBlur(gray, (ksize, ksize), 0)
    return cv2.Canny(blur, low, high)


gx, gy, mag = sobel_edges(gray)
sobel = cv2.convertScaleAbs(mag)  # scale to 0..255 for display
canny = canny_edges(gray, 100, 200)
print(f"Sobel magnitude: mean {mag.mean():.1f}, max {mag.max():.0f}")
print(f"Canny (100, 200): {np.count_nonzero(canny)} edge pixels ({np.count_nonzero(canny) / canny.size:.2%})")

fig, axes = plt.subplots(1, 3, figsize=(16, 4.6))
for ax, (title, image) in zip(axes, [("Original Image", gray), ("Sobel Edge Detection", sobel), ("Canny Edge Detection", canny)]):
    ax.imshow(image, cmap="gray")
    ax.set_title(title)
    ax.axis("off")
fig.tight_layout()
fig.savefig(OUT / "lab02_original_sobel_canny.png", dpi=120)

# Sobel x responds to vertical edges, Sobel y to horizontal ones
fig, axes = plt.subplots(1, 2, figsize=(12, 4.6))
for ax, (title, image) in zip(axes, [("Sobel x (vertical edges)", gx), ("Sobel y (horizontal edges)", gy)]):
    ax.imshow(np.abs(image), cmap="gray")
    ax.set_title(title)
    ax.axis("off")
fig.tight_layout()
fig.savefig(OUT / "lab02_sobel_xy.png", dpi=120)

# Threshold and kernel experiments
settings = [(50, 150, 3), (100, 200, 3), (150, 300, 3), (100, 200, 5)]
fig, axes = plt.subplots(1, len(settings), figsize=(18, 3.8))
for ax, (low, high, k) in zip(axes, settings):
    edges = canny_edges(gray, low, high, k)
    share = np.count_nonzero(edges) / edges.size
    print(f"Canny ({low}, {high}), {k}x{k} blur: {share:.2%} edge pixels")
    ax.imshow(edges, cmap="gray")
    ax.set_title(f"low {low}, high {high}, {k}x{k}: {share:.1%}")
    ax.axis("off")
fig.tight_layout()
fig.savefig(OUT / "lab02_canny_thresholds.png", dpi=120)
print(f"Saved figures to {OUT}")
