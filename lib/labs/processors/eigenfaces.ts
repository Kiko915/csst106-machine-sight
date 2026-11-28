import type { LabProcessor } from "../types";
import { grayToImage, resize } from "@/lib/cv/ops";
import { figure, lineChart, tableImage } from "@/lib/cv/draw";
import { predictSvm, trainSvm } from "@/lib/cv/svm";
import { combineRows, gram, topEigen } from "@/lib/cv/linalg";

type Meta = {
  n_samples: number;
  h: number;
  w: number;
  names: string[];
  labels: number[];
  train: number[];
  test: number[];
};

type Pca = {
  mean: Float64Array;
  /** Unit eigenvectors in pixel space, largest variance first */
  components: Float64Array[];
  /** Variance along each component */
  variance: number[];
  totalVariance: number;
  /** Unwhitened projections onto every component: train and test rows */
  train: Float64Array[];
  test: Float64Array[];
  ms: number;
  phases: string;
};

const MAX_COMPONENTS = 200;

let dataset: Promise<{ meta: Meta; X: Uint8Array }> | null = null;
let pcaCache: Pca | null = null;

function loadDataset() {
  if (!dataset) {
    dataset = Promise.all([
      fetch("/data/lfw/meta.json").then((r) => r.json() as Promise<Meta>),
      fetch("/data/lfw/faces.bin").then((r) => r.arrayBuffer()),
    ]).then(([meta, buf]) => ({ meta, X: new Uint8Array(buf) }));
    dataset.catch(() => {
      dataset = null;
    });
  }
  return dataset;
}

/**
 * PCA on the training faces through the Gram matrix A A' (n x n, with n
 * faces fewer than d pixels). Its leading eigenvectors u map to the
 * principal axes v = A' u / sqrt(lambda), and the training projections are
 * simply sqrt(lambda) u. Only the top components are needed, so they come
 * from Lanczos iteration instead of a full eigendecomposition.
 */
function fitPca(meta: Meta, X: Uint8Array): Pca {
  const t0 = performance.now();
  const d = meta.h * meta.w;
  const n = meta.train.length;
  const mean = new Float64Array(d);
  for (const s of meta.train) for (let p = 0; p < d; p++) mean[p] += X[s * d + p];
  for (let p = 0; p < d; p++) mean[p] /= n;
  const A = new Float64Array(n * d);
  meta.train.forEach((s, i) => {
    for (let p = 0; p < d; p++) A[i * d + p] = X[s * d + p] - mean[p];
  });

  const t1 = performance.now();
  const G = gram(A, n, d);
  const t2 = performance.now();
  let trace = 0;
  for (let i = 0; i < n; i++) trace += G[i * n + i];
  const { values, vectors } = topEigen(G, n, MAX_COMPONENTS, Math.min(n, 360));
  const K = values.length;
  const t3 = performance.now();

  // Principal axes in pixel space: v = A' u / sqrt(lambda)
  const components = combineRows(
    vectors.map((u, c) => u.map((x) => x / Math.sqrt(values[c]))),
    A,
    n,
    d,
  );

  const t4 = performance.now();
  const train = meta.train.map((_, s) => Float64Array.from({ length: K }, (_, c) => Math.sqrt(values[c]) * vectors[c][s]));
  const x = new Float64Array(d);
  const test = meta.test.map((s) => {
    for (let p = 0; p < d; p++) x[p] = X[s * d + p] - mean[p];
    return Float64Array.from({ length: K }, (_, c) => {
      const v = components[c];
      let z = 0;
      for (let p = 0; p < d; p++) z += x[p] * v[p];
      return z;
    });
  });

  return {
    mean,
    components,
    variance: values.map((l) => l / (n - 1)),
    totalVariance: trace / (n - 1),
    train,
    test,
    ms: performance.now() - t0,
    phases: `center ${(t1 - t0).toFixed(0)}, gram ${(t2 - t1).toFixed(0)}, eigen ${(t3 - t2).toFixed(0)}, axes ${(t4 - t3).toFixed(0)}, project ${(performance.now() - t4).toFixed(0)} ms`,
  };
}

/** First k projections, optionally whitened to unit variance. */
function features(z: Float64Array, pca: Pca, k: number, whiten: boolean) {
  const out = new Float64Array(k);
  for (let c = 0; c < k; c++) out[c] = whiten ? z[c] / Math.sqrt(pca.variance[c]) : z[c];
  return out;
}

function faceImage(values: ArrayLike<number>, h: number, w: number, normalize: boolean, zoom = 3) {
  let lo = 0;
  let hi = 255;
  if (normalize) {
    lo = Infinity;
    hi = -Infinity;
    for (let i = 0; i < values.length; i++) {
      lo = Math.min(lo, values[i]);
      hi = Math.max(hi, values[i]);
    }
  }
  const span = hi - lo || 1;
  const g = new Uint8ClampedArray(h * w);
  for (let i = 0; i < g.length; i++) g[i] = ((values[i] - lo) / span) * 255;
  const img = grayToImage({ w, h, d: g });
  return resize(img, w * zoom, h * zoom, "bilinear");
}

const short = (name: string) => name.split(" ").slice(-1)[0];

/**
 * Lab 5: Eigenfaces. PCA (whitened) on LFW faces of people with at least 70
 * images, then an RBF SVM with balanced class weights on the projections,
 * as in the lab sheet's scikit-learn pipeline.
 */
const eigenfaces: LabProcessor = async (_input, params) => {
  const { meta, X } = await loadDataset();
  const d = meta.h * meta.w;
  if (!pcaCache) pcaCache = fitPca(meta, X);
  const pca = pcaCache;

  const k = Math.min(pca.components.length, Math.round(Number(params.components)));
  const whiten = params.whiten !== false;
  const C = Number(params.C);

  const row = (s: number) => Float64Array.from({ length: d }, (_, p) => X[s * d + p]);
  const Ztrain = pca.train.map((z) => features(z, pca, k, whiten));
  const ytrain = meta.train.map((s) => meta.labels[s]);

  // gamma="scale": 1 / (n_features * X.var())
  let mean = 0;
  let sq = 0;
  let cnt = 0;
  for (const z of Ztrain)
    for (let i = 0; i < z.length; i++) {
      mean += z[i];
      sq += z[i] * z[i];
      cnt++;
    }
  mean /= cnt;
  const variance = sq / cnt - mean * mean;
  const gamma = 1 / (k * variance);

  const t0 = performance.now();
  const model = trainSvm(Ztrain, ytrain, { C, gamma, balanced: true });
  const svmMs = performance.now() - t0;

  const results = meta.test.map((s, i) => ({
    s,
    truth: meta.labels[s],
    pred: predictSvm(model, features(pca.test[i], pca, k, whiten)),
  }));
  const accuracy = results.filter((r) => r.pred === r.truth).length / results.length;

  // Classification report
  const reportRows = meta.names.map((name, c) => {
    const tp = results.filter((r) => r.pred === c && r.truth === c).length;
    const fp = results.filter((r) => r.pred === c && r.truth !== c).length;
    const fn = results.filter((r) => r.pred !== c && r.truth === c).length;
    const precision = tp + fp ? tp / (tp + fp) : 0;
    const recall = tp + fn ? tp / (tp + fn) : 0;
    const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
    return { name, precision, recall, f1, support: tp + fn };
  });
  const macro = (key: "precision" | "recall" | "f1") => reportRows.reduce((a, r) => a + r[key], 0) / reportRows.length;
  const weighted = (key: "precision" | "recall" | "f1") =>
    reportRows.reduce((a, r) => a + r[key] * r.support, 0) / results.length;

  // Explained variance
  const ratios = pca.variance.map((v) => v / pca.totalVariance);
  const cumulative: number[] = [];
  ratios.reduce((acc, r) => {
    cumulative.push(acc + r);
    return acc + r;
  }, 0);
  const k90 = cumulative.findIndex((c) => c >= 0.9) + 1;
  const retained = cumulative[k - 1];

  const eig = (c: number) => faceImage(pca.components[c], meta.h, meta.w, true);
  const gallery = figure(
    Array.from({ length: 12 }, (_, c) => ({ title: `eigenface ${c}`, image: eig(c) })),
    { cols: 4, panelWidth: 150, title: "First 12 Eigenfaces" },
  );
  const firstLast = figure(
    [0, 1, 2, k - 3, k - 2, k - 1].map((c) => ({ title: `eigenface ${c}`, image: eig(c) })),
    { cols: 3, panelWidth: 150, title: `First three and last three of ${k} components` },
  );

  const sample = results.slice(0, 12);
  const predGallery = figure(
    sample.map((r) => ({
      title: `pred: ${short(meta.names[r.pred])}`,
      image: faceImage(row(r.s), meta.h, meta.w, false),
      caption: `true: ${short(meta.names[r.truth])}`,
    })),
    { cols: 4, panelWidth: 150, title: "Predictions on the test set" },
  );
  const wrong = results.filter((r) => r.pred !== r.truth);
  const wrongGallery = figure(
    (wrong.length ? wrong.slice(0, 12) : sample.slice(0, 1)).map((r) => ({
      title: `pred: ${short(meta.names[r.pred])}`,
      image: faceImage(row(r.s), meta.h, meta.w, false),
      caption: `true: ${short(meta.names[r.truth])}`,
    })),
    { cols: 4, panelWidth: 150, title: `Misclassified test faces (${wrong.length} of ${results.length})` },
  );

  const recon = results.slice(0, 4).flatMap((r, i) => {
    const x = row(r.s);
    const z = pca.test[i];
    const back = new Float64Array(d);
    for (let p = 0; p < d; p++) back[p] = pca.mean[p];
    for (let c = 0; c < k; c++) for (let p = 0; p < d; p++) back[p] += z[c] * pca.components[c][p];
    return [
      { title: `original (${short(meta.names[r.truth])})`, image: faceImage(x, meta.h, meta.w, false) },
      { title: `${k} components`, image: faceImage(back, meta.h, meta.w, false) },
    ];
  });
  const reconFig = figure(
    [{ title: "mean face", image: faceImage(pca.mean, meta.h, meta.w, false) }, ...recon],
    { cols: 3, panelWidth: 150, title: "Mean face and reconstructions" },
  );

  const chart = lineChart(cumulative, {
    title: `Cumulative explained variance (90% at ${k90} components)`,
    xLabel: "Number of components",
    yLabel: "Cumulative explained variance",
    hLine: 0.9,
    vLine: k90 - 1,
    yMax: 1,
  });

  const f = (v: number) => v.toFixed(2);
  const table = tableImage(
    [
      ["", "precision", "recall", "f1-score", "support"],
      ...reportRows.map((r) => [r.name, f(r.precision), f(r.recall), f(r.f1), String(r.support)]),
      ["accuracy", "", "", f(accuracy), String(results.length)],
      ["macro avg", f(macro("precision")), f(macro("recall")), f(macro("f1")), String(results.length)],
      ["weighted avg", f(weighted("precision")), f(weighted("recall")), f(weighted("f1")), String(results.length)],
    ],
    { width: 600, title: "Classification report (test set)", colWidths: [180, 100, 100, 100, 100] },
  );

  return {
    outputs: [
      { label: "Eigenfaces", image: gallery },
      { label: "Explained variance", image: chart },
      { label: "Classification report", image: table },
      { label: "Predictions", image: predGallery },
      { label: "Misclassified", image: wrongGallery },
      { label: "First vs last eigenfaces", image: firstLast },
      { label: "Reconstruction", image: reconFig },
    ],
    metrics: {
      "Samples / features / classes": `${meta.n_samples} / ${d} (${meta.h}x${meta.w}) / ${meta.names.length}`,
      "Train / test": `${meta.train.length} / ${meta.test.length}`,
      Components: k,
      "Variance retained": `${(retained * 100).toFixed(1)}%`,
      "Components for 90%": k90,
      Whitening: whiten ? "on" : "off",
      "SVM gamma (scale)": gamma.toExponential(2),
      Accuracy: `${(accuracy * 100).toFixed(1)}%`,
      "Macro F1": f(macro("f1")),
      Misclassified: `${wrong.length} of ${results.length}`,
      "PCA time": `${pca.ms.toFixed(0)} ms (computed once)`,
      "PCA phases": pca.phases,
      "SVM time": `${svmMs.toFixed(0)} ms`,
    },
  };
};

export default eigenfaces;
