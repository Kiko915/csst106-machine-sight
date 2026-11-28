/**
 * Multi-class RBF Support Vector Machine, one-vs-one like libsvm (the solver
 * behind scikit-learn's SVC). Each binary problem is solved with SMO using
 * second-order working set selection. Supports per-class C, which is how
 * class_weight="balanced" is applied.
 */

export type SvmModel = {
  classes: number[];
  gamma: number;
  sv: Float64Array[];
  /** One binary model per class pair (a, b) */
  pairs: { a: number; b: number; idx: number[]; coef: number[]; rho: number }[];
};

function rbf(a: Float64Array, b: Float64Array, gamma: number) {
  let d = 0;
  for (let i = 0; i < a.length; i++) {
    const t = a[i] - b[i];
    d += t * t;
  }
  return Math.exp(-gamma * d);
}

/** Binary SMO on the dual: min 1/2 a'Qa - e'a, 0 <= a_i <= C_i, y'a = 0. */
function smo(K: (i: number, j: number) => number, y: Int8Array, C: Float64Array, eps = 1e-3, maxIter = 100000) {
  const n = y.length;
  const alpha = new Float64Array(n);
  const G = new Float64Array(n).fill(-1);
  const Q = (i: number, j: number) => y[i] * y[j] * K(i, j);
  const up = (t: number) => (y[t] === 1 && alpha[t] < C[t]) || (y[t] === -1 && alpha[t] > 0);
  const low = (t: number) => (y[t] === 1 && alpha[t] > 0) || (y[t] === -1 && alpha[t] < C[t]);

  for (let iter = 0; iter < maxIter; iter++) {
    let i = -1;
    let gmax = -Infinity;
    for (let t = 0; t < n; t++) {
      if (up(t) && -y[t] * G[t] > gmax) {
        gmax = -y[t] * G[t];
        i = t;
      }
    }
    if (i < 0) break;
    let j = -1;
    let gmin = Infinity;
    let best = Infinity;
    for (let t = 0; t < n; t++) {
      if (!low(t)) continue;
      const v = -y[t] * G[t];
      if (v < gmin) gmin = v;
      const b = gmax - v;
      if (b > 0) {
        const a = Math.max(1e-12, Q(i, i) + Q(t, t) - 2 * y[i] * y[t] * Q(i, t));
        const obj = -(b * b) / a;
        if (obj < best) {
          best = obj;
          j = t;
        }
      }
    }
    if (j < 0 || gmax - gmin < eps) break;

    const oldAi = alpha[i];
    const oldAj = alpha[j];
    if (y[i] !== y[j]) {
      const quad = Math.max(1e-12, Q(i, i) + Q(j, j) + 2 * Q(i, j));
      const delta = (-G[i] - G[j]) / quad;
      const diff = alpha[i] - alpha[j];
      alpha[i] += delta;
      alpha[j] += delta;
      if (diff > 0 && alpha[j] < 0) {
        alpha[j] = 0;
        alpha[i] = diff;
      } else if (diff <= 0 && alpha[i] < 0) {
        alpha[i] = 0;
        alpha[j] = -diff;
      }
      if (diff > C[i] - C[j] && alpha[i] > C[i]) {
        alpha[i] = C[i];
        alpha[j] = C[i] - diff;
      } else if (diff <= C[i] - C[j] && alpha[j] > C[j]) {
        alpha[j] = C[j];
        alpha[i] = C[j] + diff;
      }
    } else {
      const quad = Math.max(1e-12, Q(i, i) + Q(j, j) - 2 * Q(i, j));
      const delta = (G[i] - G[j]) / quad;
      const sum = alpha[i] + alpha[j];
      alpha[i] -= delta;
      alpha[j] += delta;
      if (sum > C[i] && alpha[i] > C[i]) {
        alpha[i] = C[i];
        alpha[j] = sum - C[i];
      } else if (sum <= C[i] && alpha[j] < 0) {
        alpha[j] = 0;
        alpha[i] = sum;
      }
      if (sum > C[j] && alpha[j] > C[j]) {
        alpha[j] = C[j];
        alpha[i] = sum - C[j];
      } else if (sum <= C[j] && alpha[i] < 0) {
        alpha[i] = 0;
        alpha[j] = sum;
      }
    }
    const dAi = alpha[i] - oldAi;
    const dAj = alpha[j] - oldAj;
    for (let t = 0; t < n; t++) G[t] += Q(t, i) * dAi + Q(t, j) * dAj;
  }

  // Bias from free support vectors (libsvm's rho)
  let sum = 0;
  let nFree = 0;
  let ub = Infinity;
  let lb = -Infinity;
  for (let t = 0; t < n; t++) {
    const yG = y[t] * G[t];
    if (alpha[t] > 0 && alpha[t] < C[t]) {
      sum += yG;
      nFree++;
    } else if ((y[t] === 1 && alpha[t] >= C[t]) || (y[t] === -1 && alpha[t] <= 0)) lb = Math.max(lb, yG);
    else ub = Math.min(ub, yG);
  }
  const rho = nFree > 0 ? sum / nFree : (ub + lb) / 2;
  return { alpha, rho };
}

/**
 * Train a one-vs-one RBF SVM. `classWeight` multiplies C per class
 * (class_weight="balanced": n_samples / (n_classes * n_c)).
 */
export function trainSvm(X: Float64Array[], labels: number[], opts: { C: number; gamma: number; balanced: boolean }): SvmModel {
  const classes = [...new Set(labels)].sort((a, b) => a - b);
  const n = X.length;
  const counts = new Map<number, number>();
  for (const l of labels) counts.set(l, (counts.get(l) ?? 0) + 1);
  const weight = (c: number) => (opts.balanced ? n / (classes.length * (counts.get(c) ?? 1)) : 1);

  // Full kernel matrix, shared by every pair
  const Kf = new Float32Array(n * n);
  for (let i = 0; i < n; i++) {
    Kf[i * n + i] = 1;
    for (let j = i + 1; j < n; j++) {
      const v = rbf(X[i], X[j], opts.gamma);
      Kf[i * n + j] = v;
      Kf[j * n + i] = v;
    }
  }

  const pairs: SvmModel["pairs"] = [];
  const used = new Set<number>();
  for (let p = 0; p < classes.length; p++) {
    for (let q = p + 1; q < classes.length; q++) {
      const a = classes[p];
      const b = classes[q];
      const idx: number[] = [];
      for (let t = 0; t < n; t++) if (labels[t] === a || labels[t] === b) idx.push(t);
      const y = Int8Array.from(idx, (t) => (labels[t] === a ? 1 : -1));
      const C = Float64Array.from(idx, (t) => opts.C * weight(labels[t]));
      const { alpha, rho } = smo((i, j) => Kf[idx[i] * n + idx[j]], y, C);
      const svIdx: number[] = [];
      const coef: number[] = [];
      for (let t = 0; t < idx.length; t++) {
        if (alpha[t] > 1e-8) {
          svIdx.push(idx[t]);
          coef.push(alpha[t] * y[t]);
          used.add(idx[t]);
        }
      }
      pairs.push({ a, b, idx: svIdx, coef, rho });
    }
  }
  return { classes, gamma: opts.gamma, sv: X, pairs };
}

export function predictSvm(model: SvmModel, x: Float64Array) {
  const votes = new Map<number, number>();
  const cache = new Map<number, number>();
  const k = (t: number) => {
    let v = cache.get(t);
    if (v === undefined) {
      v = rbf(model.sv[t], x, model.gamma);
      cache.set(t, v);
    }
    return v;
  };
  for (const p of model.pairs) {
    let f = -p.rho;
    for (let s = 0; s < p.idx.length; s++) f += p.coef[s] * k(p.idx[s]);
    const winner = f > 0 ? p.a : p.b;
    votes.set(winner, (votes.get(winner) ?? 0) + 1);
  }
  let best = model.classes[0];
  let bestVotes = -1;
  for (const c of model.classes) {
    const v = votes.get(c) ?? 0;
    if (v > bestVotes) {
      bestVotes = v;
      best = c;
    }
  }
  return best;
}
