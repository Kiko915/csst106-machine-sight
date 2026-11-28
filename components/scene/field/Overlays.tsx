"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { ctl } from "../director";
import { COLORS, range, smootherRange } from "../math";
import { placeLabel, useDomLabels } from "../labels";
import type { FieldData } from "./fieldData";
import { FIELD_H, FIELD_W, S1, S3, S5, basePos, heightPos, rotX, rotY, surfA, surfB, type V3 } from "./transforms";

/* ---------- helpers ---------- */

function lineGeometry(maxSegments: number) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(maxSegments * 6), 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50);
  return g;
}

function staticLines(points: number[], dashed = false) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50);
  if (dashed) new THREE.LineSegments(g).computeLineDistances();
  return g;
}

function useLineMaterial(color: string, dashed = false) {
  const mat = useMemo(
    () =>
      dashed
        ? new THREE.LineDashedMaterial({ color, transparent: true, dashSize: 0.06, gapSize: 0.05, depthTest: false })
        : new THREE.LineBasicMaterial({ color, transparent: true, depthTest: false }),
    [color, dashed],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  return mat;
}

/** Overlay visibility: only once its state dominates the blend. */
const vis = (state: number) => smootherRange(ctl.ov.w[state], 0.72, 1) * ctl.field.opacity;

/* ---------- 01 channels: leader lines and labels ---------- */

function ChannelLabels() {
  const group = useRef<THREE.Group>(null);
  const mat = useLineMaterial(COLORS.inkDim, true);
  const { camera, size } = useThree();
  const labels = useDomLabels(
    ["Red", "Green", "Blue", "Grayscale"].map((t) => ({ html: t, className: "text-accent" })),
  );

  const { geo, ends } = useMemo(() => {
    const pts: number[] = [];
    const ends: V3[] = [];
    for (let k = 0; k < 4; k++) {
      const p = rotY([0, (-FIELD_H / 2) * S1.scale, 0], S1.rotY);
      const top: V3 = [p[0] + (k - 1.5) * S1.spacing, p[1] - 0.12, p[2]];
      const bottom: V3 = [top[0], top[1] - 0.75, top[2]];
      pts.push(...top, ...bottom);
      ends.push([bottom[0], bottom[1] - 0.06, bottom[2]]);
    }
    return { geo: staticLines(pts, true), ends };
  }, []);

  useFrame(() => {
    const o = vis(1);
    mat.opacity = o;
    if (!group.current) return;
    ends.forEach((p, k) => placeLabel(labels.current[k], group.current!, p, camera, size, o, [-50, 0]));
  });

  return (
    <group ref={group}>
      <lineSegments geometry={geo} material={mat} />
    </group>
  );
}

/* ---------- 02 edges: a 3x3 kernel sweeping the heightmap ---------- */

const PROBE_HTML =
  '<div class="grid grid-cols-3 gap-x-2 border-l border-accent pl-2 font-mono text-[10px] font-normal leading-tight text-ink">' +
  Array.from({ length: 9 }, () => "<span>000</span>").join("") +
  '</div><div class="mt-1 pl-2 text-accent">|G| <span data-g>000</span></div>';

function KernelProbe({ data }: { data: FieldData }) {
  const group = useRef<THREE.Group>(null);
  const mat = useLineMaterial(COLORS.accent);
  const geo = useMemo(() => lineGeometry(8), []);
  const { camera, size } = useThree();
  const panel = useDomLabels([{ html: PROBE_HTML }]);
  const { width: w, height: h, lum } = data;

  useFrame(() => {
    const o = vis(2);
    mat.opacity = o;
    const el = panel.current[0];
    if (o < 0.01 || !group.current) {
      if (el) el.style.opacity = "0";
      return;
    }

    const span = w - 2;
    const idx = Math.floor(ctl.time * 24) % (span * 14);
    const row = Math.floor(idx / span);
    const x = 1 + (row % 2 === 0 ? idx % span : span - 1 - (idx % span));
    const y = Math.min(h - 2, 4 + row * Math.floor((h - 8) / 13));

    const L = (xx: number, yy: number) => lum[Math.min(h - 1, Math.max(0, yy)) * w + Math.min(w - 1, Math.max(0, xx))];
    const corner = (cx: number, cy: number): V3 => {
      const p = heightPos(cx / w, cy / h, L(Math.round(cx - 0.5), Math.round(cy - 0.5)));
      return [p[0], p[1] + 0.06, p[2] + 0.036];
    };
    const arr = geo.getAttribute("position").array as Float32Array;
    let n = 0;
    for (let i = 0; i <= 3; i++) {
      arr.set([...corner(x - 1 + i, y - 1), ...corner(x - 1 + i, y + 2)], n);
      n += 6;
      arr.set([...corner(x - 1, y - 1 + i), ...corner(x + 2, y - 1 + i)], n);
      n += 6;
    }
    geo.getAttribute("position").needsUpdate = true;

    // Live Sobel readout for the window under the probe
    if (el) {
      const kx = [-1, 0, 1, -2, 0, 2, -1, 0, 1];
      const ky = [-1, -2, -1, 0, 0, 0, 1, 2, 1];
      const spans = el.querySelectorAll("span");
      let k = 0;
      let gx = 0;
      let gy = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const v = L(x + dx, y + dy);
          gx += kx[k] * v;
          gy += ky[k] * v;
          spans[k].textContent = String(Math.round(v * 255)).padStart(3, "0");
          k++;
        }
      spans[9].textContent = (Math.hypot(gx, gy) * 255).toFixed(0).padStart(3, "0");
      // Keep the readout on screen: flip it to the left side near the right edge
      const flip = x > w * 0.55;
      placeLabel(el, group.current, corner(flip ? x - 2 : x + 3, y - 1), camera, size, o, flip ? [-112, -100] : [12, -100]);
    }
  });

  return (
    <group ref={group}>
      <lineSegments geometry={geo} material={mat} />
    </group>
  );
}

/* ---------- 03 histogram: baseline and intensity labels ---------- */

const s3 = (x: number, y: number, z: number): V3 => {
  const p = rotX(rotY([x, y, z], S3.rotY), S3.rotX);
  return [p[0], p[1] + S3.y, p[2]];
};

function HistogramAxis() {
  const group = useRef<THREE.Group>(null);
  const mat = useLineMaterial(COLORS.ink);
  const { camera, size } = useThree();
  const y0 = -S3.height / 2 - 0.1;
  const z0 = S3.depth / 2 + 0.05;
  const labels = useDomLabels([
    { html: "0", className: "text-mute-2" },
    { html: "128", className: "text-mute-2" },
    { html: "255", className: "text-mute-2" },
    { html: "Intensity", className: "text-accent" },
  ]);
  const anchors: V3[] = [
    s3(-S3.width / 2, y0 - 0.2, z0),
    s3(0, y0 - 0.2, z0),
    s3(S3.width / 2, y0 - 0.2, z0),
    s3(0, y0 - 0.5, z0),
  ];

  const geo = useMemo(() => {
    const pts: number[] = [...s3(-S3.width / 2, y0, z0), ...s3(S3.width / 2, y0, z0)];
    for (let i = 0; i <= 8; i++) {
      const x = -S3.width / 2 + (i / 8) * S3.width;
      pts.push(...s3(x, y0, z0), ...s3(x, y0 - 0.1, z0));
    }
    return staticLines(pts);
  }, [y0, z0]);

  useFrame(() => {
    const o = vis(3);
    mat.opacity = o;
    if (!group.current) return;
    anchors.forEach((p, i) => placeLabel(labels.current[i], group.current!, p, camera, size, o, [-50, 0]));
  });

  return (
    <group ref={group}>
      <lineSegments geometry={geo} material={mat} />
    </group>
  );
}

/* ---------- 04 features: keypoints and matches across two views ---------- */

function FeatureMatches({ data }: { data: FieldData }) {
  const ink = useLineMaterial(COLORS.ink);
  const red = useLineMaterial(COLORS.accent);
  const { circles, matches, count } = useMemo(() => {
    const kps = data.keypoints;
    const aspect = data.width / data.height;
    const circle: number[] = [];
    const ring = (map: (u: number, v: number) => V3, u: number, v: number, r: number, angle: number) => {
      const seg = 20;
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * Math.PI * 2;
        const a1 = ((i + 1) / seg) * Math.PI * 2;
        circle.push(...map(u + Math.cos(a0) * r, v + Math.sin(a0) * r * aspect), ...map(u + Math.cos(a1) * r, v + Math.sin(a1) * r * aspect));
      }
      circle.push(...map(u, v), ...map(u + Math.cos(angle) * r, v + Math.sin(angle) * r * aspect));
    };
    const match: number[] = [];
    for (const k of kps) {
      const r = (k.scale * 2.2) / data.width;
      ring(surfA, k.u, k.v, r, k.angle);
      ring(surfB, k.u, k.v, r, k.angle);
      match.push(...surfA(k.u, k.v), ...surfB(k.u, k.v));
    }
    return { circles: staticLines(circle), matches: staticLines(match), count: kps.length };
  }, [data]);

  useFrame(() => {
    const o = vis(4);
    ink.opacity = o;
    red.opacity = o * 0.75;
    const shown = Math.round(range(ctl.ov.local, 0.22, 0.55) * count);
    matches.setDrawRange(0, shown * 2);
  });

  return (
    <group>
      <lineSegments geometry={circles} material={ink} />
      <lineSegments geometry={matches} material={red} />
    </group>
  );
}

/* ---------- 05 PCA: principal axes of the RGB cloud ---------- */

function PcaAxes({ data }: { data: FieldData }) {
  const m1 = useLineMaterial(COLORS.accent);
  const m2 = useLineMaterial(COLORS.ink);
  const m3 = useLineMaterial(COLORS.inkDim);
  const mats = [m1, m2, m3];
  const plane = useLineMaterial(COLORS.inkDim, true);
  const group = useRef<THREE.Group>(null);
  const { camera, size } = useThree();
  const total = data.eigval.reduce((a, b) => a + b, 0) || 1;
  const labels = useDomLabels(
    data.eigval.map((v, k) => ({
      html: `PC${k + 1} ${((v / total) * 100).toFixed(1)}%`,
      className: k === 0 ? "text-accent" : "text-ink",
    })),
  );

  const { axes, ends, planeGeo } = useMemo(() => {
    const axes: THREE.BufferGeometry[] = [];
    const ends: V3[] = [];
    data.eigvec.forEach((e, k) => {
      const len = Math.max(0.35, 2.4 * Math.sqrt(Math.max(data.eigval[k], 0)) * S5.scale);
      axes.push(staticLines([-e[0] * len, -e[1] * len, -e[2] * len, e[0] * len, e[1] * len, e[2] * len]));
      ends.push([e[0] * (len + 0.15), e[1] * (len + 0.15), e[2] * (len + 0.15)]);
    });
    const [e1, e2] = data.eigvec;
    const s = 2.6;
    const c = (a: number, b: number): V3 => [(e1[0] * a + e2[0] * b) * s, (e1[1] * a + e2[1] * b) * s, (e1[2] * a + e2[2] * b) * s];
    const planeGeo = staticLines(
      [...c(-1, -1), ...c(1, -1), ...c(1, -1), ...c(1, 1), ...c(1, 1), ...c(-1, 1), ...c(-1, 1), ...c(-1, -1)],
      true,
    );
    return { axes, ends, planeGeo };
  }, [data]);

  useFrame(() => {
    const o = vis(5);
    mats.forEach((m) => (m.opacity = o));
    plane.opacity = o * ctl.field.flatten;
    const g = group.current;
    if (!g) return;
    g.rotation.set(S5.rotX, S5.rotY0 + ctl.time * S5.spin, 0, "XYZ");
    ends.forEach((p, k) => placeLabel(labels.current[k], g, p, camera, size, o, [-50, -50]));
  });

  return (
    <group ref={group}>
      {axes.map((g, k) => (
        <lineSegments key={k} geometry={g} material={mats[k]} />
      ))}
      <lineSegments geometry={planeGeo} material={plane} />
    </group>
  );
}

/* ---------- 06 detection: grid, candidate boxes, then the survivors ---------- */

function DetectionBoxes({ data }: { data: FieldData }) {
  const group = useRef<THREE.Group>(null);
  const gridMat = useLineMaterial(COLORS.inkDim);
  const candMat = useLineMaterial(COLORS.ink);
  const finalMat = useLineMaterial(COLORS.accent);
  const { camera, size } = useThree();
  const labels = useDomLabels(
    data.objects.map((o) => ({ html: o.label, className: "bg-accent px-1 !text-[10px] text-bg" })),
  );

  const { grid, cands, finals, tags } = useMemo(() => {
    const rect = (x: number, y: number, w: number, h: number) => {
      const a = basePos(x, y);
      const b = basePos(x + w, y + h);
      const z = 0.02;
      return [a[0], a[1], z, b[0], a[1], z, b[0], a[1], z, b[0], b[1], z, b[0], b[1], z, a[0], b[1], z, a[0], b[1], z, a[0], a[1], z];
    };
    const g: number[] = [];
    const cols = 12;
    const rows = 9;
    for (let i = 0; i <= cols; i++) g.push(...basePos(i / cols, 0), ...basePos(i / cols, 1));
    for (let j = 0; j <= rows; j++) g.push(...basePos(0, j / rows), ...basePos(1, j / rows));

    let seed = 42;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647 - 0.5;
    };
    const c: number[] = [];
    const f: number[] = [];
    const tags: V3[] = [];
    for (const o of data.objects) {
      const [x, y, w, h] = o.box;
      for (let k = 0; k < 5; k++) c.push(...rect(x + rnd() * w * 0.35, y + rnd() * h * 0.3, w * (1 + rnd() * 0.5), h * (1 + rnd() * 0.4)));
      f.push(...rect(x, y, w, h));
      tags.push(basePos(x, y));
    }
    return { grid: staticLines(g), cands: staticLines(c), finals: staticLines(f), tags };
  }, [data]);

  useFrame(() => {
    const o = vis(6);
    const p = ctl.ov.local;
    gridMat.opacity = o * 0.5 * range(p, 0.08, 0.18) * (1 - range(p, 0.4, 0.48));
    const flicker = 0.6 + 0.4 * Math.sin(ctl.time * 9);
    candMat.opacity = o * flicker * range(p, 0.18, 0.26) * (1 - range(p, 0.36, 0.44));
    const fin = o * range(p, 0.4, 0.48);
    finalMat.opacity = fin;
    if (!group.current) return;
    tags.forEach((t, i) => placeLabel(labels.current[i], group.current!, t, camera, size, fin, [0, -100]));
  });

  return (
    <group ref={group}>
      <lineSegments geometry={grid} material={gridMat} />
      <lineSegments geometry={cands} material={candMat} />
      <lineSegments geometry={finals} material={finalMat} />
    </group>
  );
}

/* ---------- 07 segmentation: cluster count ---------- */

function SegmentLabel() {
  const group = useRef<THREE.Group>(null);
  const { camera, size } = useThree();
  const labels = useDomLabels([{ html: "k-means, k = 5", className: "text-accent" }]);
  useFrame(() => {
    if (group.current) placeLabel(labels.current[0], group.current, [-FIELD_W * 0.42, -FIELD_H * 0.5, 0], camera, size, vis(7));
  });
  return <group ref={group} />;
}

export function FieldOverlays({ data }: { data: FieldData }) {
  return (
    <>
      <ChannelLabels />
      <KernelProbe data={data} />
      <HistogramAxis />
      <FeatureMatches data={data} />
      <PcaAxes data={data} />
      <DetectionBoxes data={data} />
      <SegmentLabel />
    </>
  );
}
