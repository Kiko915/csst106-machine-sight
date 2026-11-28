"""
Prepare the Lab 5 face dataset for the browser, exactly as the lab sheet
loads it, and record a scikit-learn reference run.

  fetch_lfw_people(min_faces_per_person=70, resize=0.4)
  train_test_split(test_size=0.2, random_state=42)

Writes:
  public/data/lfw/faces.bin    uint8 pixels, n_samples x (h * w), row-major
  public/data/lfw/meta.json    shape, names, labels, train/test indices
  python/outputs/lab05_sklearn_reference.json   PCA + SVM results from scikit-learn

Run from the project root:  python python/tools/prepare_lfw.py
"""
import json
from pathlib import Path

import numpy as np
from sklearn.datasets import fetch_lfw_people
from sklearn.decomposition import PCA
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split
from sklearn.svm import SVC

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "public" / "data" / "lfw"
OUTPUTS = ROOT / "python" / "outputs"
DATA.mkdir(parents=True, exist_ok=True)
OUTPUTS.mkdir(parents=True, exist_ok=True)

lfw = fetch_lfw_people(min_faces_per_person=70, resize=0.4)
n_samples, h, w = lfw.images.shape
print("pixel range:", float(lfw.data.min()), float(lfw.data.max()))

# Stored as 8-bit, the same precision the web workbench works with
scale = 255.0 if lfw.data.max() <= 1.0 else 1.0
X8 = np.clip(np.round(lfw.data * scale), 0, 255).astype(np.uint8)
y = lfw.target
names = [str(n) for n in lfw.target_names]

idx = np.arange(n_samples)
train_idx, test_idx = train_test_split(idx, test_size=0.2, random_state=42)

X8.tofile(DATA / "faces.bin")
(DATA / "meta.json").write_text(
    json.dumps(
        {
            "source": "Labeled Faces in the Wild via sklearn.datasets.fetch_lfw_people(min_faces_per_person=70, resize=0.4)",
            "n_samples": int(n_samples),
            "h": int(h),
            "w": int(w),
            "names": names,
            "labels": [int(v) for v in y],
            "train": [int(v) for v in train_idx],
            "test": [int(v) for v in test_idx],
        }
    )
)
print(f"faces.bin: {n_samples} x {h}x{w}, classes: {names}")

# scikit-learn reference on the same 8-bit data and split
X = X8.astype(np.float64)
X_train, X_test, y_train, y_test = X[train_idx], X[test_idx], y[train_idx], y[test_idx]
pca = PCA(n_components=150, svd_solver="randomized", whiten=True, random_state=42).fit(X_train)
clf = SVC(kernel="rbf", class_weight="balanced").fit(pca.transform(X_train), y_train)
pred = clf.predict(pca.transform(X_test))

full = PCA().fit(X_train)
cum = np.cumsum(full.explained_variance_ratio_)
k90 = int(np.argmax(cum >= 0.90)) + 1

report = classification_report(y_test, pred, target_names=names, output_dict=True, zero_division=0)
ref = {
    "n_train": int(len(train_idx)),
    "n_test": int(len(test_idx)),
    "accuracy": float(accuracy_score(y_test, pred)),
    "variance_150": float(np.sum(pca.explained_variance_ratio_)),
    "k90": k90,
    "report": report,
}
(OUTPUTS / "lab05_sklearn_reference.json").write_text(json.dumps(ref, indent=1))
print(json.dumps({k: ref[k] for k in ("n_train", "n_test", "accuracy", "variance_150", "k90")}))
