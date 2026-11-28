export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 at a, 1 at b, clamped */
export const range = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const smootherRange = (x: number, a: number, b: number) => smooth(range(x, a, b));
/** Exponential interpolation, for zooms that should feel linear to the eye */
export const elerp = (a: number, b: number, t: number) => a * Math.pow(b / a, t);

/** Frame-rate independent exponential damping toward a target */
export const damp = (current: number, target: number, lambda: number, dt: number) =>
  lerp(current, target, 1 - Math.exp(-lambda * dt));

export const COLORS = {
  bg: "#121111",
  ink: "#c8c8c8",
  inkDim: "#6f6f6f",
  accent: "#ff4a2e",
} as const;
