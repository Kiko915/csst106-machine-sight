"""
Lab 5: PCA in Computer Vision (Eigenfaces). The four tasks of the sheet:

  1. Load LFW faces (people with at least 70 images, resize 0.4) and split them.
  2. PCA with whitening; plot the cumulative explained variance and find how
     many components keep 90% of it.
  3. Show the Eigenfaces (the first three and the last three).
  4. Train an RBF SVM on the projections, report precision, recall and F1,
     and show the misclassified faces.

The pixels are rounded to 8 bits so the run matches the web workbench, which
loads the same faces from the site.

Run from the project root:  python python/lab05_eigenfaces.py
Figures and the report are saved to python/outputs/lab05/.
"""
from pathlib import Path

import matplotlib
import numpy as np

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from sklearn.datasets import fetch_lfw_people
from sklearn.decomposition import PCA
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split
from sklearn.svm import SVC

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "python" / "outputs" / "lab05"
OUT.mkdir(parents=True, exist_ok=True)

# 1. Data: each face is flattened into one row of h * w pixel features
lfw = fetch_lfw_people(min_faces_per_person=70, resize=0.4)
n_samples, h, w = lfw.images.shape
X = np.round(lfw.data * (255.0 if lfw.data.max() <= 1 else 1.0)).clip(0, 255)
y, names = lfw.target, lfw.target_names
print(f"{n_samples} faces of {len(names)} people, {h} x {w} = {X.shape[1]} features")
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
print(f"train {len(X_train)}, test {len(X_test)}")

# 2. Explained variance of every component (PCA centers the data itself)
full = PCA().fit(X_train)
cumulative = np.cumsum(full.explained_variance_ratio_)
k90 = int(np.argmax(cumulative >= 0.90)) + 1
print(f"Components for 90% of the variance: {k90}")
plt.figure(figsize=(7, 4))
plt.plot(np.arange(1, len(cumulative) + 1), cumulative)
plt.axhline(0.90, color="#ff4a2e", linestyle="--", label="90%")
plt.axvline(k90, color="0.5", linestyle=":", label=f"{k90} components")
plt.xlim(0, 300)
plt.xlabel("Number of components")
plt.ylabel("Cumulative explained variance")
plt.legend()
plt.tight_layout()
plt.savefig(OUT / "lab05_explained_variance.png", dpi=120)

n_components = 150
pca = PCA(n_components=n_components, svd_solver="randomized", whiten=True, random_state=42).fit(X_train)
print(f"{n_components} components keep {pca.explained_variance_ratio_.sum():.1%} of the variance")

# 3. Eigenfaces: the principal axes reshaped back into images
eigenfaces = pca.components_.reshape((n_components, h, w))
picks = [0, 1, 2, n_components - 3, n_components - 2, n_components - 1]
fig, axes = plt.subplots(2, 3, figsize=(6, 5.5))
for ax, i in zip(axes.flat, picks):
    ax.imshow(eigenfaces[i], cmap="gray")
    ax.set_title(f"eigenface {i}")
    ax.axis("off")
fig.suptitle("First three and last three Eigenfaces")
fig.tight_layout()
fig.savefig(OUT / "lab05_eigenfaces.png", dpi=120)

# 4. Whitened projections into an RBF SVM with balanced class weights
Z_train, Z_test = pca.transform(X_train), pca.transform(X_test)
clf = SVC(kernel="rbf", class_weight="balanced").fit(Z_train, y_train)
pred = clf.predict(Z_test)
report = classification_report(y_test, pred, target_names=names, zero_division=0)
print(report)
(OUT / "lab05_classification_report.txt").write_text(report)

wrong = np.flatnonzero(pred != y_test)
print(f"Misclassified: {len(wrong)} of {len(y_test)}")
short = lambda i: names[i].split()[-1]
fig, axes = plt.subplots(3, 4, figsize=(8, 8))
for ax, i in zip(axes.flat, wrong[:12]):
    ax.imshow(X_test[i].reshape(h, w), cmap="gray")
    ax.set_title(f"pred: {short(pred[i])}\ntrue: {short(y_test[i])}", fontsize=9)
    ax.axis("off")
fig.tight_layout()
fig.savefig(OUT / "lab05_misclassified.png", dpi=120)

# Whitening and the number of components
for k, whiten in [(150, False), (50, True), (100, True), (150, True), (200, True)]:
    p = PCA(n_components=k, svd_solver="randomized", whiten=whiten, random_state=42).fit(X_train)
    acc = accuracy_score(y_test, SVC(kernel="rbf", class_weight="balanced").fit(p.transform(X_train), y_train).predict(p.transform(X_test)))
    print(f"k={k:<4} whiten={str(whiten):<5} accuracy {acc:.1%}")
print(f"Saved figures to {OUT}")
