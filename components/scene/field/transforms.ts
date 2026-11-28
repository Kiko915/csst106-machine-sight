/**
 * Placement constants for every Pixel Field state, shared by the vertex
 * shader (injected as GLSL literals) and the JS overlays (keypoints, boxes,
 * kernel probe), so lines drawn in JS land exactly on the points drawn on
 * the GPU. Rotation conventions match the GLSL helpers in shader.ts.
 */

export const FIELD_W = 7.2;
export const FIELD_H = 5.4;

export const S1 = { scale: 0.46, rotY: -0.95, spacing: 1.7 };
export const S2 = { scale: 0.86, height: 1.15, tilt: -1.02 };
export const S3 = { width: 7.2, height: 3.9, depth: 0.9, rotY: 0.42, rotX: 0.22, y: 0.45 };
export const S4A = { scale: 0.56, rotY: 0.26, x: -2.2, y: 0.05 };
export const S4B = { scale: 0.42, rotZ: 0.32, rotY: -0.3, x: 2.3, y: -0.12 };
export const S5 = { scale: 4.2, rotX: 0.38, rotY0: 0.55, spin: 0.12 };
export const S7 = { scale: 0.74, spacing: 0.85, rotY: -0.62, rotX: -0.16 };

export type V3 = [number, number, number];

export const rotX = ([x, y, z]: V3, a: number): V3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x, y * c - z * s, y * s + z * c];
};
export const rotY = ([x, y, z]: V3, a: number): V3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x * c + z * s, y, -x * s + z * c];
};
export const rotZ = ([x, y, z]: V3, a: number): V3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x * c - y * s, x * s + y * c, z];
};

export const basePos = (u: number, v: number): V3 => [(u - 0.5) * FIELD_W, (0.5 - v) * FIELD_H, 0];

export const heightPos = (u: number, v: number, lum: number): V3 => {
  const b = basePos(u, v);
  return rotX([b[0] * S2.scale, b[1] * S2.scale, lum * S2.height], S2.tilt);
};

export const surfA = (u: number, v: number): V3 => {
  const b = basePos(u, v);
  const p = rotY([b[0] * S4A.scale, b[1] * S4A.scale, 0], S4A.rotY);
  return [p[0] + S4A.x, p[1] + S4A.y, p[2]];
};

export const surfB = (u: number, v: number): V3 => {
  const b = basePos(u, v);
  let p: V3 = [b[0] * S4B.scale, b[1] * S4B.scale, 0];
  p = rotZ(p, S4B.rotZ);
  p = rotY(p, S4B.rotY);
  return [p[0] + S4B.x, p[1] + S4B.y, p[2]];
};
