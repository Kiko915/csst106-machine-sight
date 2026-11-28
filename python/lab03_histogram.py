"""
Lab 3: Histogram. Global histogram equalization, CLAHE and linear contrast
stretching, each shown with its histogram and cumulative distribution, and
luminance-only equalization of a color image.

Run from the project root:  python python/lab03_histogram.py [image]
Figures are saved to python/outputs/lab03/.
"""
import sys
from pathlib import Path

import cv2
import matplotlib
import numpy as np

matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "python" / "outputs" / "lab03"
OUT.mkdir(parents=True, exist_ok=True)
path = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "public" / "samples" / "night-traffic.jpg"

img = cv2.imread(str(path))
if img is None:
    raise SystemExit(f"Could not read {path}")
scale = min(1.0, 960 / max(img.shape[:2]))
img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

# Part 1: global equalization maps each level through the normalized CDF
equalized = cv2.equalizeHist(gray)

# CLAHE: equalize 8 x 8 tiles separately, clipping each histogram at 2x the
# mean bin height, then blend neighbouring tiles bilinearly
clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8)).apply(gray)

# Part 2: linear contrast stretching between the 2nd and 98th percentiles
lo, hi = np.percentile(gray, (2, 98))
stretched = np.clip((gray.astype(np.float32) - lo) * 255.0 / (hi - lo), 0, 255).astype(np.uint8)


def describe(name, im):
    print(f"{name:<12} mean {im.mean():6.1f}  std {im.std():5.1f}  range {im.min()}-{im.max()}")


for name, im in [("Original", gray), ("Equalized", equalized), ("CLAHE", clahe), ("Stretched", stretched)]:
    describe(name, im)


def show_hist(ax, im, title):
    hist = cv2.calcHist([im], [0], None, [256], [0, 256]).ravel()
    cdf = hist.cumsum()
    ax.bar(np.arange(256), hist, width=1.0, color="0.35")
    ax2 = ax.twinx()
    ax2.plot(cdf / cdf[-1], color="#ff4a2e")
    ax2.set_yticks([])
    ax.set_xlim(0, 255)
    ax.set_yticks([])
    ax.set_title(title)
    ax.set_xlabel("Intensity")


images = [("Original (grayscale)", gray), ("Global equalization", equalized), ("CLAHE (clip 2, 8x8)", clahe), ("Contrast stretch (2-98%)", stretched)]
fig, axes = plt.subplots(2, 4, figsize=(20, 8))
for col, (title, im) in enumerate(images):
    axes[0, col].imshow(im, cmap="gray", vmin=0, vmax=255)
    axes[0, col].set_title(title)
    axes[0, col].axis("off")
    show_hist(axes[1, col], im, f"Histogram: {title.split(' (')[0].lower()}")
fig.tight_layout()
fig.savefig(OUT / "lab03_equalization.png", dpi=110)

# Color image: equalize only the luminance (Y of YUV) so hues are preserved
yuv = cv2.cvtColor(img, cv2.COLOR_BGR2YUV)
yuv[:, :, 0] = cv2.equalizeHist(yuv[:, :, 0])
color_eq = cv2.cvtColor(yuv, cv2.COLOR_YUV2BGR)
fig, axes = plt.subplots(1, 2, figsize=(12, 4.4))
for ax, (title, im) in zip(axes, [("Original", img), ("Equalized luminance (YUV)", color_eq)]):
    ax.imshow(cv2.cvtColor(im, cv2.COLOR_BGR2RGB))
    ax.set_title(title)
    ax.axis("off")
fig.tight_layout()
fig.savefig(OUT / "lab03_color_equalization.png", dpi=110)
print(f"Saved figures to {OUT}")
