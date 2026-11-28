/**
 * A procedural dusk street scene, painted with Canvas 2D.
 *
 * It stands in for a photograph wherever the site needs one without a
 * network dependency: the home page Pixel Field and the workbench samples.
 * Because the scene is drawn from known shapes, it also knows where its
 * objects are, which gives the YOLO chapter honest ground-truth boxes.
 *
 * Coordinates below are fractions of width and height; colors are image
 * content, not UI tokens.
 */

export type SceneObject = {
  label: "person" | "car" | "traffic light";
  /** Normalized box: x, y, w, h in 0..1 */
  box: [number, number, number, number];
};

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export const SCENE_OBJECTS: SceneObject[] = [
  { label: "car", box: [0.5, 0.635, 0.255, 0.175] },
  { label: "person", box: [0.268, 0.53, 0.07, 0.3] },
  { label: "person", box: [0.85, 0.555, 0.045, 0.19] },
  { label: "traffic light", box: [0.118, 0.285, 0.05, 0.14] },
];

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function paintStreetScene(ctx: Ctx2D, w: number, h: number) {
  const X = (f: number) => f * w;
  const Y = (f: number) => f * h;
  const rand = mulberry32(7106);
  const horizon = 0.56;

  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, Y(horizon));
  sky.addColorStop(0, "#16203d");
  sky.addColorStop(0.45, "#3b3a66");
  sky.addColorStop(0.78, "#a5546a");
  sky.addColorStop(1, "#f2934e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, Y(horizon));

  // Sun, low and warm
  const sun = ctx.createRadialGradient(X(0.68), Y(0.47), 0, X(0.68), Y(0.47), Y(0.16));
  sun.addColorStop(0, "rgba(255,226,150,1)");
  sun.addColorStop(0.35, "rgba(255,190,110,0.85)");
  sun.addColorStop(1, "rgba(255,150,90,0)");
  ctx.fillStyle = sun;
  ctx.fillRect(X(0.5), Y(0.28), X(0.36), Y(0.3));
  ctx.fillStyle = "#ffe7a6";
  ctx.beginPath();
  ctx.arc(X(0.68), Y(0.47), Y(0.055), 0, Math.PI * 2);
  ctx.fill();

  // Far skyline silhouettes
  ctx.fillStyle = "#2a2740";
  let x = 0.18;
  while (x < 0.82) {
    const bw = 0.03 + rand() * 0.05;
    const top = 0.3 + rand() * 0.18;
    ctx.fillRect(X(x), Y(top), X(bw), Y(horizon - top) + 1);
    x += bw * (0.85 + rand() * 0.3);
  }

  // Near buildings with lit windows
  const building = (bx: number, bw: number, top: number, wall: string) => {
    ctx.fillStyle = wall;
    ctx.fillRect(X(bx), Y(top), X(bw), Y(horizon - top) + 1);
    const cols = Math.max(2, Math.round(bw / 0.028));
    const rows = Math.max(3, Math.round((horizon - top) / 0.05));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lit = rand() > 0.42;
        ctx.fillStyle = lit ? `rgba(255,${190 + Math.floor(rand() * 50)},110,${0.55 + rand() * 0.45})` : "rgba(20,18,28,0.6)";
        ctx.fillRect(
          X(bx + (c + 0.28) * (bw / cols)),
          Y(top + (r + 0.3) * ((horizon - top) / rows)),
          X((bw / cols) * 0.44),
          Y(((horizon - top) / rows) * 0.42),
        );
      }
    }
  };
  building(0.0, 0.11, 0.12, "#3a2f3f");
  building(0.11, 0.1, 0.24, "#4a3a47");
  building(0.79, 0.09, 0.2, "#433645");
  building(0.88, 0.12, 0.08, "#352c3c");

  // Pavement and road
  ctx.fillStyle = "#4d4650";
  ctx.fillRect(0, Y(horizon), w, h - Y(horizon));
  ctx.fillStyle = "#2c2a31";
  ctx.beginPath();
  ctx.moveTo(X(0.36), Y(horizon));
  ctx.lineTo(X(0.64), Y(horizon));
  ctx.lineTo(X(1.12), h);
  ctx.lineTo(X(-0.12), h);
  ctx.closePath();
  ctx.fill();

  // Curb lines
  ctx.strokeStyle = "#8a8090";
  ctx.lineWidth = Math.max(1, h / 200);
  ctx.beginPath();
  ctx.moveTo(X(0.36), Y(horizon));
  ctx.lineTo(X(-0.12), h);
  ctx.moveTo(X(0.64), Y(horizon));
  ctx.lineTo(X(1.12), h);
  ctx.stroke();

  // Lane dashes in perspective
  ctx.fillStyle = "#e9e1c8";
  for (let i = 0; i < 6; i++) {
    const t0 = 0.08 + i * 0.16;
    const t1 = t0 + 0.07;
    const y0 = horizon + (1 - horizon) * t0 * t0;
    const y1 = horizon + (1 - horizon) * t1 * t1;
    const hw0 = 0.004 + t0 * 0.012;
    const hw1 = 0.004 + t1 * 0.012;
    ctx.beginPath();
    ctx.moveTo(X(0.5 - hw0), Y(y0));
    ctx.lineTo(X(0.5 + hw0), Y(y0));
    ctx.lineTo(X(0.5 + hw1), Y(y1));
    ctx.lineTo(X(0.5 - hw1), Y(y1));
    ctx.closePath();
    ctx.fill();
  }

  // Crosswalk near the bottom
  ctx.fillStyle = "#d9d2bd";
  for (let i = 0; i < 9; i++) {
    const cx = 0.1 + i * 0.1;
    ctx.fillRect(X(cx), Y(0.9), X(0.05), Y(0.035));
  }

  // Traffic light on a pole
  ctx.fillStyle = "#1d1c22";
  ctx.fillRect(X(0.138), Y(0.42), X(0.01), Y(0.25));
  ctx.fillStyle = "#24232a";
  ctx.fillRect(X(0.118), Y(0.285), X(0.05), Y(0.14));
  const lamp = (cy: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(X(0.143), Y(cy), Y(0.016), 0, Math.PI * 2);
    ctx.fill();
  };
  lamp(0.31, "#ff3b2f");
  lamp(0.355, "#4a3a1e");
  lamp(0.4, "#1f3a2a");

  // Car
  const car = { x: 0.5, y: 0.635, w: 0.255, h: 0.175 };
  ctx.fillStyle = "#c2352b";
  ctx.beginPath();
  ctx.moveTo(X(car.x + 0.01), Y(car.y + 0.14));
  ctx.lineTo(X(car.x + 0.01), Y(car.y + 0.08));
  ctx.lineTo(X(car.x + 0.055), Y(car.y + 0.07));
  ctx.lineTo(X(car.x + 0.085), Y(car.y + 0.01));
  ctx.lineTo(X(car.x + 0.185), Y(car.y + 0.01));
  ctx.lineTo(X(car.x + 0.215), Y(car.y + 0.07));
  ctx.lineTo(X(car.x + car.w), Y(car.y + 0.085));
  ctx.lineTo(X(car.x + car.w), Y(car.y + 0.14));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#9cc3d6";
  ctx.beginPath();
  ctx.moveTo(X(car.x + 0.068), Y(car.y + 0.068));
  ctx.lineTo(X(car.x + 0.092), Y(car.y + 0.022));
  ctx.lineTo(X(car.x + 0.13), Y(car.y + 0.022));
  ctx.lineTo(X(car.x + 0.13), Y(car.y + 0.068));
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(X(car.x + 0.14), Y(car.y + 0.068));
  ctx.lineTo(X(car.x + 0.14), Y(car.y + 0.022));
  ctx.lineTo(X(car.x + 0.18), Y(car.y + 0.022));
  ctx.lineTo(X(car.x + 0.203), Y(car.y + 0.068));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#121111";
  for (const wx of [0.06, 0.2]) {
    ctx.beginPath();
    ctx.arc(X(car.x + wx), Y(car.y + 0.14), Y(0.034), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#6b6670";
  for (const wx of [0.06, 0.2]) {
    ctx.beginPath();
    ctx.arc(X(car.x + wx), Y(car.y + 0.14), Y(0.015), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#fff1bf";
  ctx.fillRect(X(car.x + car.w - 0.014), Y(car.y + 0.092), X(0.012), Y(0.018));

  // Person, near, teal jacket
  const person = (px: number, py: number, s: number, coat: string) => {
    ctx.fillStyle = "#e1b48f";
    ctx.beginPath();
    ctx.arc(X(px), Y(py + 0.025 * s), Y(0.024 * s), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = coat;
    ctx.fillRect(X(px - 0.022 * s), Y(py + 0.05 * s), X(0.044 * s), Y(0.12 * s));
    ctx.fillStyle = "#1b1a21";
    ctx.fillRect(X(px - 0.018 * s), Y(py + 0.17 * s), X(0.015 * s), Y(0.12 * s));
    ctx.fillRect(X(px + 0.003 * s), Y(py + 0.17 * s), X(0.015 * s), Y(0.12 * s));
  };
  person(0.303, 0.53, 1, "#2d7391");
  person(0.872, 0.555, 0.63, "#e3b23c");
}

/** Paint the street scene into a fresh ImageData of the given size. */
export function streetSceneImage(w: number, h: number): ImageData {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  paintStreetScene(ctx, w, h);
  return ctx.getImageData(0, 0, w, h);
}

/**
 * Paint at high resolution and downsample, so a tiny Pixel Field still gets
 * smooth, anti-aliased colors.
 */
export function streetSceneSmall(w: number, h: number, supersample = 4): ImageData {
  const big = document.createElement("canvas");
  big.width = w * supersample;
  big.height = h * supersample;
  paintStreetScene(big.getContext("2d")!, big.width, big.height);
  const small = document.createElement("canvas");
  small.width = w;
  small.height = h;
  const ctx = small.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(big, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
}
