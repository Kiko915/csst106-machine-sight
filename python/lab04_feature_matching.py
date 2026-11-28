"""
Lab 4: SURF Feature Detection. SURF, upright SURF (U-SURF), SIFT and ORB on
the same pair of images: the input and a copy rotated and scaled by a known
amount, so every match can be checked against the true transform.

SURF is patented and lives in OpenCV's non-free contrib module. Standard pip
wheels (opencv-python, opencv-contrib-python) are built without it, so the
SURF parts run only on an OpenCV build with OPENCV_ENABLE_NONFREE. The web
workbench has its own SURF implementation for that reason.

Run from the project root:
  python python/lab04_feature_matching.py [image] [--angle 30] [--scale 0.8]
Figures are saved to python/outputs/lab04/.
"""
import argparse
import time
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "python" / "outputs" / "lab04"
OUT.mkdir(parents=True, exist_ok=True)

parser = argparse.ArgumentParser()
parser.add_argument("image", nargs="?", default=str(ROOT / "public" / "samples" / "street-quezon-city.jpg"))
parser.add_argument("--angle", type=float, default=30)
parser.add_argument("--scale", type=float, default=0.8)
parser.add_argument("--ratio", type=float, default=0.75)
args = parser.parse_args()

img = cv2.imread(args.image, cv2.IMREAD_GRAYSCALE)
if img is None:
    raise SystemExit(f"Could not read {args.image}")
s = 640 / max(img.shape)
img1 = cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
h, w = img1.shape

# Second image: rotate about the center and scale; M maps image 1 to image 2
M = cv2.getRotationMatrix2D((w / 2, h / 2), args.angle, args.scale)
img2 = cv2.warpAffine(img1, M, (w, h))


def detectors():
    found = {}
    try:
        found["SURF"] = cv2.xfeatures2d.SURF_create(hessianThreshold=400)
        found["U-SURF"] = cv2.xfeatures2d.SURF_create(hessianThreshold=400, upright=True)
    except (AttributeError, cv2.error):
        print("SURF is not available in this OpenCV build (non-free module). Skipping SURF and U-SURF.")
    found["SIFT"] = cv2.SIFT_create()
    found["ORB"] = cv2.ORB_create(nfeatures=500)
    return found


rows = []
for name, det in detectors().items():
    det.detectAndCompute(img1, None)  # warm-up, so one-time initialization is not timed
    t0 = time.perf_counter()
    k1, d1 = det.detectAndCompute(img1, None)
    k2, d2 = det.detectAndCompute(img2, None)
    # Binary ORB descriptors use Hamming distance, float descriptors L2
    norm = cv2.NORM_HAMMING if name == "ORB" else cv2.NORM_L2
    pairs = cv2.BFMatcher(norm).knnMatch(d1, d2, k=2) if d1 is not None and d2 is not None else []
    good = [m for m, n in (p for p in pairs if len(p) == 2) if m.distance < args.ratio * n.distance]  # Lowe's ratio test
    ms = (time.perf_counter() - t0) * 1000
    # A match is correct if image-1 point mapped through M lands within 5 px
    p1 = np.float32([k1[m.queryIdx].pt for m in good]).reshape(-1, 2)
    p2 = np.float32([k2[m.trainIdx].pt for m in good]).reshape(-1, 2)
    correct = int(np.sum(np.linalg.norm(p1 @ M[:, :2].T + M[:, 2] - p2, axis=1) < 5)) if len(good) else 0
    rows.append((name, len(k1), len(k2), len(good), correct, ms))
    vis = cv2.drawMatches(img1, k1, img2, k2, good[:80], None, flags=cv2.DrawMatchesFlags_NOT_DRAW_SINGLE_POINTS)
    cv2.imwrite(str(OUT / f"lab04_matches_{name.lower().replace('-', '')}.jpg"), vis)

print(f"\nSecond image rotated {args.angle:g} degrees, scaled x{args.scale:g}; ratio test {args.ratio}")
print(f"{'Method':<8}{'Keypoints':>14}{'Matches':>9}{'Correct':>14}{'Time (ms)':>11}")
for name, n1, n2, m, c, ms in rows:
    print(f"{name:<8}{f'{n1} / {n2}':>14}{m:>9}{f'{c} ({c / max(m, 1):.0%})':>14}{ms:>11.0f}")

# Hessian threshold sweep (SURF only)
try:
    for t in (100, 400, 1000):
        print(f"SURF keypoints at Hessian threshold {t}: {len(cv2.xfeatures2d.SURF_create(t).detect(img1))}")
except (AttributeError, cv2.error):
    pass
print(f"Saved match images to {OUT}")
