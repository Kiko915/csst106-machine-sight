import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { PartId } from "./layout";

/**
 * Geometry builders for each camera part, all procedural. Every part is
 * built around its own local origin; layout.ts places it on the optical axis.
 * Pieces of one part are merged into a single geometry so its edge drawing
 * is computed once.
 */

export const merge = (geos: THREE.BufferGeometry[]) => {
  const flat = geos.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    n.deleteAttribute("uv");
    if (!n.getAttribute("normal")) n.computeVertexNormals();
    return n;
  });
  return mergeGeometries(flat, false)!;
};

const at = (g: THREE.BufferGeometry, x: number, y: number, z: number) => g.translate(x, y, z);

/** Revolve a (radius, z) profile around the Z axis. */
function lathe(profile: [number, number][], segments = 64) {
  const g = new THREE.LatheGeometry(
    profile.map(([r, z]) => new THREE.Vector2(r, z)),
    segments,
  );
  g.rotateX(Math.PI / 2);
  return g;
}

/** Hollow tube from z = 0 to z = len with an optional outer chamfer. */
function tube(rOut: number, rIn: number, len: number, chamfer = 0.04) {
  return lathe([
    [rIn, 0],
    [rOut - chamfer, 0],
    [rOut, chamfer],
    [rOut, len - chamfer],
    [rOut - chamfer, len],
    [rIn, len],
    [rIn, 0],
  ]);
}

/** Knurled grip ring: a toothed outline extruded along Z. */
export function knurled(rOut: number, rIn: number, len: number, teeth: number) {
  const shape = new THREE.Shape();
  const n = teeth * 2;
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * Math.PI * 2;
    const r = k % 2 === 0 ? rOut : rOut - 0.045;
    if (k === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false, curveSegments: 48 });
}

/** Radial thumb screw that locks a ring, pointing +Y. */
function thumbScrew(radius: number, z: number) {
  const shaft = new THREE.CylinderGeometry(0.06, 0.06, 0.3, 12);
  at(shaft, 0, radius + 0.12, z);
  const head = new THREE.CylinderGeometry(0.15, 0.15, 0.12, 20);
  at(head, 0, radius + 0.3, z);
  return [shaft, head];
}

/** Lens element with spherical surfaces, centered on z = 0. */
export function lens(r: number, t: number, rFront: number, rBack: number, steps = 5) {
  const pts: [number, number][] = [];
  const sag = (R: number, rho: number) => (R === Infinity ? 0 : Math.sign(R) * (Math.abs(R) - Math.sqrt(R * R - rho * rho)));
  for (let i = 0; i <= steps; i++) {
    const rho = (r * i) / steps;
    pts.push([rho, -t / 2 + sag(rBack, rho)]);
  }
  for (let i = steps; i >= 0; i--) {
    const rho = (r * i) / steps;
    pts.push([rho, t / 2 - sag(rFront, rho)]);
  }
  return lathe(pts, 64);
}

export function buildPart(id: PartId): THREE.BufferGeometry {
  switch (id) {
    case "body": {
      const shell = new RoundedBoxGeometry(3, 3, 3.2, 2, 0.16);
      const parts: THREE.BufferGeometry[] = [shell];
      for (const sx of [-0.8, 0.8])
        for (const sz of [-0.95, 0.95]) {
          parts.push(at(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 16), sx, 1.5, sz));
          const side = new THREE.CylinderGeometry(0.09, 0.09, 0.04, 16).rotateZ(Math.PI / 2);
          parts.push(at(side, 1.5, sx, sz));
          const side2 = new THREE.CylinderGeometry(0.09, 0.09, 0.04, 16).rotateZ(Math.PI / 2);
          parts.push(at(side2, -1.5, sx, sz));
        }
      parts.push(at(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 20), 0, -1.5, 0));
      parts.push(at(new THREE.BoxGeometry(0.95, 0.45, 0.14), 0.45, 0.45, -1.66));
      parts.push(at(new THREE.CylinderGeometry(0.32, 0.32, 0.16, 24).rotateX(Math.PI / 2), -0.55, 0.45, -1.66));
      parts.push(at(new THREE.CylinderGeometry(0.2, 0.2, 0.18, 6).rotateX(Math.PI / 2), -0.55, 0.45, -1.7));
      parts.push(at(new THREE.BoxGeometry(0.16, 0.08, 0.06), 0.85, -0.85, -1.62));
      parts.push(at(new THREE.BoxGeometry(1.8, 0.06, 0.04), 0, -0.4, -1.62));
      return merge(parts);
    }
    case "pcb": {
      const parts: THREE.BufferGeometry[] = [new THREE.BoxGeometry(2.7, 2.7, 0.1)];
      const chips: [number, number, number, number][] = [
        [0.55, 0.5, -0.7, 0.6],
        [0.4, 0.3, 0.6, 0.7],
        [0.7, 0.35, 0.3, -0.75],
        [0.25, 0.25, -0.8, -0.6],
        [0.25, 0.25, -0.4, -0.6],
      ];
      for (const [w, h, x, y] of chips) parts.push(at(new THREE.BoxGeometry(w, h, 0.12), x, y, -0.11));
      parts.push(at(new THREE.BoxGeometry(1.6, 0.18, 0.2), 0, 1.15, -0.15));
      return merge(parts);
    }
    case "sensor": {
      const parts: THREE.BufferGeometry[] = [
        new THREE.BoxGeometry(1.9, 1.7, 0.2),
        at(new THREE.BoxGeometry(1.25, 0.94, 0.04), 0, 0, 0.12),
      ];
      for (let i = 0; i < 12; i++) {
        const x = -0.82 + (i / 11) * 1.64;
        parts.push(at(new THREE.BoxGeometry(0.05, 0.14, 0.04), x, 0.9, -0.04));
        parts.push(at(new THREE.BoxGeometry(0.05, 0.14, 0.04), x, -0.9, -0.04));
      }
      return merge(parts);
    }
    case "cfa":
      return new THREE.PlaneGeometry(1.25, 0.94);
    case "ir":
      return merge([new THREE.BoxGeometry(1.6, 1.42, 0.06), at(new THREE.BoxGeometry(1.75, 1.57, 0.02), 0, 0, -0.04)]);
    case "flange":
      return lathe([
        [0.95, 0],
        [1.3, 0],
        [1.3, 0.12],
        [1.18, 0.16],
        [1.18, 0.28],
        [0.95, 0.28],
        [0.95, 0],
      ]);
    case "thread": {
      const prof: [number, number][] = [[0.9, 0]];
      const teeth = 7;
      for (let i = 0; i <= teeth * 2; i++) prof.push([i % 2 === 0 ? 0.99 : 1.06, (i / (teeth * 2)) * 0.32]);
      prof.push([0.9, 0.32], [0.9, 0]);
      return lathe(prof, 56);
    }
    case "housingA":
      return tube(1.28, 0.95, 0.6);
    case "rearElement":
      return lens(0.82, 0.5, 1.6, 2.2);
    case "irisRing":
      return merge([knurled(1.42, 1.0, 0.6, 72), ...thumbScrew(1.42, 0.3)]);
    case "housingB":
      return tube(1.3, 0.96, 0.6);
    case "midElement":
      return lens(0.9, 0.44, 1.4, -2.6);
    case "focusRing":
      return merge([knurled(1.52, 1.0, 0.9, 96), ...thumbScrew(1.52, 0.45)]);
    case "housingC":
      return lathe([
        [1.0, 0],
        [1.34, 0],
        [1.34, 0.36],
        [1.4, 0.42],
        [1.4, 0.6],
        [1.0, 0.6],
        [1.0, 0],
      ]);
    case "frontElement":
      return lens(1.1, 0.42, 1.9, -4.5);
    case "bezel":
      return lathe([
        [1.12, 0],
        [1.42, 0],
        [1.42, 0.34],
        [1.36, 0.4],
        [1.16, 0.4],
        [1.16, 0.3],
        [1.12, 0.3],
        [1.12, 0],
      ]);
    case "iris":
      return irisBlade();
  }
}

/** One crescent-shaped iris blade; seven of them form the diaphragm. */
export function irisBlade() {
  const shape = new THREE.Shape();
  const span = 1.7;
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * span;
    const p = [Math.cos(a) * 0.95, Math.sin(a) * 0.95];
    if (i === 0) shape.moveTo(p[0], p[1]);
    else shape.lineTo(p[0], p[1]);
  }
  for (let i = steps; i >= 0; i--) {
    const a = (i / steps) * span;
    const r = 0.95 - 0.48 * Math.sin((Math.PI * i) / steps);
    shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false });
}

export const IRIS_PIVOT: [number, number] = [0.95, 0];

/** Grid lines across the sensor die, drawn on top of its surface. */
export function dieGrid(cols: number, rows: number, w: number, h: number, z: number) {
  const pts: number[] = [];
  for (let i = 0; i <= cols; i++) {
    const x = -w / 2 + (i / cols) * w;
    pts.push(x, -h / 2, z, x, h / 2, z);
  }
  for (let j = 0; j <= rows; j++) {
    const y = -h / 2 + (j / rows) * h;
    pts.push(-w / 2, y, z, w / 2, y, z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  return g;
}

/** A small RGGB Bayer mosaic texture for the color filter array part. */
export function bayerTexture(cols = 32, rows = 24) {
  const data = new Uint8Array(cols * rows * 4);
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4;
      const ex = x % 2;
      const ey = y % 2;
      const [r, g, b] = ex === 0 && ey === 0 ? [190, 52, 40] : ex === 1 && ey === 1 ? [48, 82, 190] : [52, 150, 74];
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  const tex = new THREE.DataTexture(data, cols, rows, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = true;
  tex.needsUpdate = true;
  return tex;
}
