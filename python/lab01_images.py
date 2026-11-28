"""
Lab 1: Images. How an image is stored and how it is manipulated with OpenCV:
shape, data type, BGR channels, grayscale, reading and changing a pixel,
cropping a region of interest, resizing and rotating.

Run from the project root:  python python/lab01_images.py [image]
Figures are saved to python/outputs/lab01/.
"""
import sys
from pathlib import Path

import cv2
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "python" / "outputs" / "lab01"
OUT.mkdir(parents=True, exist_ok=True)
path = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "public" / "samples" / "street-quezon-city.jpg"

img = cv2.imread(str(path))  # OpenCV loads color images as B, G, R
if img is None:
    raise SystemExit(f"Could not read {path}")
# Work at most 960 px wide, like the web workbench
scale = min(1.0, 960 / max(img.shape[:2]))
img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)


def rgb(bgr):
    """Matplotlib expects R, G, B."""
    return cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)


# 1. Representation
h, w, c = img.shape
print(f"Shape (height, width, channels): {img.shape}")
print(f"Data type: {img.dtype}, values 0..255, {img.size} numbers, {img.nbytes / 1024:.0f} KB")

# 2. Grayscale: Y = 0.299 R + 0.587 G + 0.114 B
gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
print(f"Grayscale shape: {gray.shape}")

# 3. Read one pixel (row y, column x), then change a small block around it
x, y = round(0.62 * (w - 1)), round(0.58 * (h - 1))
b, g, r = img[y, x]
print(f"Pixel at (x={x}, y={y}): B={b}, G={g}, R={r}, gray={gray[y, x]}")
edited = img.copy()
edited[y - 7 : y + 8, x - 7 : x + 8] = (0, 0, 255)  # pure red in BGR
print(f"After the change: {edited[y, x]}")

# 4. Crop, resize and rotate
roi = img[round(0.33 * h) : round(0.78 * h), round(0.38 * w) : round(0.78 * w)]
small = cv2.resize(img, (w // 2, h // 2), interpolation=cv2.INTER_AREA)
rotated = cv2.rotate(img, cv2.ROTATE_90_CLOCKWISE)
print(f"ROI: {roi.shape}, resized: {small.shape}, rotated: {rotated.shape}")

fig, axes = plt.subplots(2, 3, figsize=(14, 8.5))
panels = [
    ("Original (color)", rgb(img), None),
    ("Grayscale", gray, "gray"),
    (f"Pixel ({x}, {y}) set to red", rgb(edited), None),
    (f"Cropped ROI {roi.shape[1]} x {roi.shape[0]}", rgb(roi), None),
    (f"Resized x0.5 ({small.shape[1]} x {small.shape[0]})", rgb(small), None),
    ("Rotated 90 degrees clockwise", rgb(rotated), None),
]
for ax, (title, image, cmap) in zip(axes.flat, panels):
    ax.imshow(image, cmap=cmap)
    ax.set_title(title)
    ax.axis("off")
fig.suptitle("Lab 1: original, grayscale and manipulated images")
fig.tight_layout()
fig.savefig(OUT / "lab01_images.png", dpi=120)

# Color channels: each one is a grayscale map of how much of that color is present
fig, axes = plt.subplots(1, 3, figsize=(14, 3.8))
for ax, ch, name in zip(axes, cv2.split(img), ("Blue", "Green", "Red")):
    ax.imshow(ch, cmap="gray")
    ax.set_title(f"{name} channel")
    ax.axis("off")
fig.suptitle("OpenCV stores color as B, G, R")
fig.tight_layout()
fig.savefig(OUT / "lab01_channels.png", dpi=120)
print(f"Saved figures to {OUT}")
