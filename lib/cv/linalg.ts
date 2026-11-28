/**
 * Small dense linear algebra for PCA in the browser: a blocked Gram matrix,
 * the top eigenpairs of a symmetric matrix by Lanczos iteration with full
 * reorthogonalization (far cheaper than a full eigendecomposition when only
 * the leading components are needed), and a blocked row combination.
 */

/** G = A A' for A stored row-major as n rows of length d. */
export function gram(A: Float64Array, n: number, d: number) {
  const G = new Float64Array(n * n);
  let i = 0;
  for (; i + 3 < n; i += 4) {
    const r0 = i * d;
    const r1 = r0 + d;
    const r2 = r1 + d;
    const r3 = r2 + d;
    for (let j = i; j < n; j++) {
      const rj = j * d;
      let s0 = 0;
      let s1 = 0;
      let s2 = 0;
      let s3 = 0;
      for (let p = 0; p < d; p++) {
        const b = A[rj + p];
        s0 += A[r0 + p] * b;
        s1 += A[r1 + p] * b;
        s2 += A[r2 + p] * b;
        s3 += A[r3 + p] * b;
      }
      G[i * n + j] = G[j * n + i] = s0;
      if (j >= i + 1) G[(i + 1) * n + j] = G[j * n + i + 1] = s1;
      if (j >= i + 2) G[(i + 2) * n + j] = G[j * n + i + 2] = s2;
      if (j >= i + 3) G[(i + 3) * n + j] = G[j * n + i + 3] = s3;
    }
  }
  for (; i < n; i++) {
    for (let j = i; j < n; j++) {
      let s = 0;
      for (let p = 0; p < d; p++) s += A[i * d + p] * A[j * d + p];
      G[i * n + j] = G[j * n + i] = s;
    }
  }
  return G;
}

function dot(a: Float64Array, b: Float64Array) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

/**
 * Eigenvalues and eigenvectors of a symmetric tridiagonal matrix by the
 * implicit QL algorithm (tql2 from EISPACK/JAMA). `d` is the diagonal and
 * `sub[i]` couples rows i and i + 1; both are consumed. Eigenvectors come
 * back as rows of W (W[j * n + k] is component k of eigenvector j), which
 * keeps the plane rotations on contiguous memory.
 */
function tridiagEigen(d: Float64Array, sub: Float64Array, n: number) {
  const e = new Float64Array(n);
  for (let i = 0; i < n - 1; i++) e[i] = sub[i];
  const W = new Float64Array(n * n);
  for (let i = 0; i < n; i++) W[i * n + i] = 1;
  let f = 0;
  let tst1 = 0;
  const eps = Number.EPSILON;
  for (let l = 0; l < n; l++) {
    tst1 = Math.max(tst1, Math.abs(d[l]) + Math.abs(e[l]));
    let m = l;
    while (m < n - 1 && Math.abs(e[m]) > eps * tst1) m++;
    if (m > l) {
      do {
        let g = d[l];
        let p = (d[l + 1] - g) / (2 * e[l]);
        let r = Math.hypot(p, 1);
        if (p < 0) r = -r;
        d[l] = e[l] / (p + r);
        d[l + 1] = e[l] * (p + r);
        const dl1 = d[l + 1];
        let h = g - d[l];
        for (let i = l + 2; i < n; i++) d[i] -= h;
        f += h;
        p = d[m];
        let c = 1;
        let c2 = c;
        let c3 = c;
        const el1 = e[l + 1];
        let s = 0;
        let s2 = 0;
        for (let i = m - 1; i >= l; i--) {
          c3 = c2;
          c2 = c;
          s2 = s;
          g = c * e[i];
          h = c * p;
          r = Math.hypot(p, e[i]);
          e[i + 1] = s * r;
          s = e[i] / r;
          c = p / r;
          p = c * d[i] - s * g;
          d[i + 1] = h + s * (c * g + s * d[i]);
          const a = i * n;
          const b = a + n;
          for (let k = 0; k < n; k++) {
            const hk = W[b + k];
            W[b + k] = s * W[a + k] + c * hk;
            W[a + k] = c * W[a + k] - s * hk;
          }
        }
        p = (-s * s2 * c3 * el1 * e[l]) / dl1;
        e[l] = s * p;
        d[l] = c * p;
      } while (Math.abs(e[l]) > eps * tst1);
    }
    d[l] += f;
    e[l] = 0;
  }
  return { values: d, W };
}

/**
 * Largest k eigenvalues (descending) and unit eigenvectors of the symmetric
 * n x n matrix S, using m Lanczos steps with full reorthogonalization.
 */
export function topEigen(S: Float64Array, n: number, k: number, m = Math.min(n, Math.max(2 * k, k + 60))) {
  // Single precision halves the memory traffic of the matrix-vector products
  const S32 = Float32Array.from(S);
  const Q = new Float64Array(m * n);
  const alpha = new Float64Array(m);
  const beta = new Float64Array(m);
  // Deterministic pseudo-random start vector
  let seed = 12345;
  const q0 = Q.subarray(0, n);
  for (let i = 0; i < n; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    q0[i] = seed / 0x7fffffff - 0.5;
  }
  const n0 = Math.sqrt(dot(q0, q0));
  for (let i = 0; i < n; i++) q0[i] /= n0;

  const w = new Float64Array(n);
  let steps = m;
  for (let j = 0; j < m; j++) {
    const qj = Q.subarray(j * n, (j + 1) * n);
    for (let r = 0; r < n; r++) {
      let s0 = 0;
      let s1 = 0;
      const row = r * n;
      let c = 0;
      for (; c + 1 < n; c += 2) {
        s0 += S32[row + c] * qj[c];
        s1 += S32[row + c + 1] * qj[c + 1];
      }
      if (c < n) s0 += S32[row + c] * qj[c];
      w[r] = s0 + s1;
    }
    alpha[j] = dot(w, qj);
    // Modified Gram-Schmidt against every Lanczos vector, newest first
    for (let t = j; t >= 0; t--) {
      const qt = Q.subarray(t * n, (t + 1) * n);
      const h = dot(w, qt);
      for (let i = 0; i < n; i++) w[i] -= h * qt[i];
    }
    const b = Math.sqrt(dot(w, w));
    if (j === m - 1) break;
    if (b < 1e-10 * Math.abs(alpha[0])) {
      steps = j + 1;
      break;
    }
    beta[j] = b;
    const next = Q.subarray((j + 1) * n, (j + 2) * n);
    for (let i = 0; i < n; i++) next[i] = w[i] / b;
  }

  const { values: vals, W } = tridiagEigen(alpha.slice(0, steps), beta.slice(0, steps), steps);
  const order = Array.from(vals, (v, i) => [v, i] as const)
    .sort((a, b) => b[0] - a[0])
    .slice(0, Math.min(k, steps));

  const values: number[] = [];
  const vectors: Float64Array[] = [];
  for (const [lambda, idx] of order) {
    const u = new Float64Array(n);
    const y = W.subarray(idx * steps, (idx + 1) * steps);
    for (let t = 0; t < steps; t++) {
      const s = y[t];
      const qt = Q.subarray(t * n, (t + 1) * n);
      for (let i = 0; i < n; i++) u[i] += s * qt[i];
    }
    const norm = Math.sqrt(dot(u, u));
    for (let i = 0; i < n; i++) u[i] /= norm;
    values.push(lambda);
    vectors.push(u);
  }
  return { values, vectors };
}

/**
 * Rows V_c = sum_s coef[c][s] * A_s for A (n x d, row-major), the product of
 * a K x n coefficient matrix with A, computing four output rows per pass.
 */
export function combineRows(coef: Float64Array[], A: Float64Array, n: number, d: number) {
  const K = coef.length;
  const out = Array.from({ length: K }, () => new Float64Array(d));
  let c = 0;
  for (; c + 3 < K; c += 4) {
    const v0 = out[c];
    const v1 = out[c + 1];
    const v2 = out[c + 2];
    const v3 = out[c + 3];
    for (let s = 0; s < n; s++) {
      const a0 = coef[c][s];
      const a1 = coef[c + 1][s];
      const a2 = coef[c + 2][s];
      const a3 = coef[c + 3][s];
      const base = s * d;
      for (let p = 0; p < d; p++) {
        const x = A[base + p];
        v0[p] += a0 * x;
        v1[p] += a1 * x;
        v2[p] += a2 * x;
        v3[p] += a3 * x;
      }
    }
  }
  for (; c < K; c++) {
    const v = out[c];
    for (let s = 0; s < n; s++) {
      const a = coef[c][s];
      const base = s * d;
      for (let p = 0; p < d; p++) v[p] += a * A[base + p];
    }
  }
  return out;
}
