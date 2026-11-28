import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { knurled, lens, merge } from "@/components/scene/camera/geometry";

/**
 * The computer vision objects that fall into the footer. Each kind has a
 * procedural geometry, a line drawing (hard edges plus any detail lines),
 * fill and line colors, and simple physics colliders.
 *
 * Geometries are built once and shared by every instance of a kind.
 */

export type DropKind = "pixel" | "kernel" | "lens" | "ring" | "bbox" | "keypoint" | "camera" | "histogram" | "bayer";

export type ColliderSpec =
  | { type: "cuboid"; half: [number, number, number]; offset?: [number, number, number] }
  | { type: "cylinder"; halfHeight: number; radius: number; offset?: [number, number, number]; alongZ?: boolean };

export type DropPiece = { geometry: THREE.BufferGeometry; fill: string; offset?: [number, number, number] };

export type DropDef = {
  kind: DropKind;
  label: string;
  pieces: DropPiece[];
  lines: THREE.BufferGeometry;
  lineColor: "ink" | "accent";
  colliders: ColliderSpec[];
  /** Relative spawn frequency */
  weight: number;
};

const BG = "#121111";
export const DROP_COLORS = {
  ink: "#c8c8c8",
  accent: "#ff4a2e",
  r: "#93362d",
  g: "#2d7445",
  b: "#334f92",
};

/** Edges of a geometry, optionally merged with extra line segments. */
function lineArt(geometry: THREE.BufferGeometry, threshold: number, extra: number[] = []) {
  const edges = new THREE.EdgesGeometry(geometry, threshold);
  if (!extra.length) return edges;
  const base = Array.from(edges.getAttribute("position").array as Float32Array);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([...base, ...extra], 3));
  edges.dispose();
  return g;
}

function centeredZ(g: THREE.BufferGeometry, depth: number) {
  return g.translate(0, 0, -depth / 2);
}

function frame(w: number, h: number, t: number, depth: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -h / 2);
  s.lineTo(w / 2, -h / 2);
  s.lineTo(w / 2, h / 2);
  s.lineTo(-w / 2, h / 2);
  s.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-w / 2 + t, -h / 2 + t);
  hole.lineTo(-w / 2 + t, h / 2 - t);
  hole.lineTo(w / 2 - t, h / 2 - t);
  hole.lineTo(w / 2 - t, -h / 2 + t);
  hole.closePath();
  s.holes.push(hole);
  return centeredZ(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }), depth);
}

function annulus(rOut: number, rIn: number, depth: number) {
  const s = new THREE.Shape();
  s.absarc(0, 0, rOut, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return centeredZ(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 40 }), depth);
}

let cache: DropDef[] | null = null;

export function getDropDefs(): DropDef[] {
  if (cache) return cache;

  // Pixel cube, one per color channel
  const cube = new THREE.BoxGeometry(0.5, 0.5, 0.5);
  const cubeLines = lineArt(cube, 20);
  const pixel = (fill: string): DropDef => ({
    kind: "pixel",
    label: "pixel",
    pieces: [{ geometry: cube, fill }],
    lines: cubeLines,
    lineColor: "ink",
    colliders: [{ type: "cuboid", half: [0.25, 0.25, 0.25] }],
    weight: 3,
  });

  // 3x3 convolution kernel slab with its grid drawn on the top face
  const slab = new THREE.BoxGeometry(1.05, 1.05, 0.16);
  const grid: number[] = [];
  for (let i = 1; i < 3; i++) {
    const p = -0.525 + (i * 1.05) / 3;
    grid.push(p, -0.525, 0.081, p, 0.525, 0.081, -0.525, p, 0.081, 0.525, p, 0.081);
  }

  // Lens element and knurled focus ring
  const lensGeo = lens(0.48, 0.3, 0.7, 0.7);
  const ringGeo = centeredZ(knurled(0.6, 0.42, 0.3, 36), 0.3);

  // Detection box and keypoint marker
  const bboxGeo = frame(1.2, 0.82, 0.07, 0.06);
  const kpRing = annulus(0.42, 0.35, 0.05);
  const tick = new THREE.BoxGeometry(0.42, 0.05, 0.05).translate(0.21, 0, 0);
  const kpGeo = merge([kpRing, tick]);

  // Miniature machine vision camera
  const body = new RoundedBoxGeometry(0.7, 0.7, 0.75, 2, 0.06);
  const barrel = new THREE.CylinderGeometry(0.26, 0.26, 0.5, 28).rotateX(Math.PI / 2).translate(0, 0, 0.62);
  const ringBand = new THREE.CylinderGeometry(0.3, 0.3, 0.12, 28).rotateX(Math.PI / 2).translate(0, 0, 0.55);
  const camGeo = merge([body, barrel, ringBand]);

  // Histogram block: bars on a base
  const heights = [0.25, 0.55, 0.9, 0.7, 0.4, 0.2];
  const bars = heights.map((h, i) => new THREE.BoxGeometry(0.15, h, 0.3).translate(-0.4 + i * 0.16, 0.06 + h / 2, 0));
  const histGeo = merge([new THREE.BoxGeometry(1.0, 0.12, 0.34), ...bars]);

  // Bayer tile: one RGGB block
  const cell = new THREE.BoxGeometry(0.32, 0.32, 0.12);
  const bayerPieces: DropPiece[] = [
    { geometry: cell, fill: DROP_COLORS.r, offset: [-0.165, 0.165, 0] },
    { geometry: cell, fill: DROP_COLORS.g, offset: [0.165, 0.165, 0] },
    { geometry: cell, fill: DROP_COLORS.g, offset: [-0.165, -0.165, 0] },
    { geometry: cell, fill: DROP_COLORS.b, offset: [0.165, -0.165, 0] },
  ];
  const bayerOutline = merge(bayerPieces.map((p) => cell.clone().translate(...p.offset!)));

  cache = [
    pixel(DROP_COLORS.r),
    pixel(DROP_COLORS.g),
    pixel(DROP_COLORS.b),
    {
      kind: "kernel",
      label: "3x3 kernel",
      pieces: [{ geometry: slab, fill: BG }],
      lines: lineArt(slab, 20, grid),
      lineColor: "ink",
      colliders: [{ type: "cuboid", half: [0.525, 0.525, 0.08] }],
      weight: 2,
    },
    {
      kind: "lens",
      label: "lens element",
      pieces: [{ geometry: lensGeo, fill: BG }],
      lines: lineArt(lensGeo, 5),
      lineColor: "ink",
      colliders: [{ type: "cylinder", halfHeight: 0.15, radius: 0.48, alongZ: true }],
      weight: 2,
    },
    {
      kind: "ring",
      label: "focus ring",
      pieces: [{ geometry: ringGeo, fill: BG }],
      lines: lineArt(ringGeo, 12),
      lineColor: "ink",
      colliders: [{ type: "cylinder", halfHeight: 0.15, radius: 0.6, alongZ: true }],
      weight: 1.5,
    },
    {
      kind: "bbox",
      label: "bounding box",
      pieces: [{ geometry: bboxGeo, fill: BG }],
      lines: lineArt(bboxGeo, 20),
      lineColor: "accent",
      colliders: [{ type: "cuboid", half: [0.6, 0.41, 0.03] }],
      weight: 1.6,
    },
    {
      kind: "keypoint",
      label: "keypoint",
      pieces: [{ geometry: kpGeo, fill: BG }],
      lines: lineArt(kpGeo, 20),
      lineColor: "accent",
      colliders: [{ type: "cylinder", halfHeight: 0.025, radius: 0.42, alongZ: true }],
      weight: 1.4,
    },
    {
      kind: "camera",
      label: "camera",
      pieces: [{ geometry: camGeo, fill: BG }],
      lines: lineArt(camGeo, 25),
      lineColor: "ink",
      colliders: [
        { type: "cuboid", half: [0.35, 0.35, 0.375] },
        { type: "cylinder", halfHeight: 0.25, radius: 0.28, alongZ: true, offset: [0, 0, 0.62] },
      ],
      weight: 1,
    },
    {
      kind: "histogram",
      label: "histogram",
      pieces: [{ geometry: histGeo, fill: BG }],
      lines: lineArt(histGeo, 20),
      lineColor: "ink",
      colliders: [{ type: "cuboid", half: [0.5, 0.51, 0.17], offset: [0, 0.45, 0] }],
      weight: 1,
    },
    {
      kind: "bayer",
      label: "Bayer tile",
      pieces: bayerPieces,
      lines: lineArt(bayerOutline, 20),
      lineColor: "ink",
      colliders: [{ type: "cuboid", half: [0.33, 0.33, 0.06] }],
      weight: 1.2,
    },
  ];
  return cache;
}

/** Weighted random choice of an object kind. */
export function pickDef(defs: DropDef[], rand: () => number) {
  const total = defs.reduce((a, d) => a + d.weight, 0);
  let r = rand() * total;
  for (const d of defs) {
    r -= d.weight;
    if (r <= 0) return d;
  }
  return defs[0];
}
