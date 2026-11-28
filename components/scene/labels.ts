"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

/**
 * Lightweight DOM labels for the 3D scene.
 *
 * Instead of one React root per label (drei <Html>), each label is a plain
 * div appended to #scene-labels and positioned every frame by projecting a
 * point from the scene. Text is static HTML set once.
 */

export type DomLabelSpec = { html: string; className?: string };

export function useDomLabels(specs: DomLabelSpec[]) {
  const els = useRef<HTMLDivElement[]>([]);
  const key = specs.map((s) => s.html + "|" + (s.className ?? "")).join("§");

  useEffect(() => {
    const host = document.getElementById("scene-labels");
    if (!host) return;
    const created = specs.map((s) => {
      const el = document.createElement("div");
      el.className = `absolute left-0 top-0 whitespace-nowrap font-sans text-[11px] font-semibold will-change-transform ${s.className ?? ""}`;
      el.innerHTML = s.html;
      el.style.opacity = "0";
      host.appendChild(el);
      return el;
    });
    els.current = created;
    return () => {
      created.forEach((el) => el.remove());
      els.current = [];
    };
    // specs are captured through `key`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return els;
}

const tmp = new THREE.Vector3();

/**
 * Position a label at a point given in `object`'s local space.
 * `align` shifts the label relative to the projected point, as CSS translate
 * percentages (e.g. [-50, 0] centers it horizontally).
 */
export function placeLabel(
  el: HTMLElement | undefined,
  object: THREE.Object3D,
  local: [number, number, number],
  camera: THREE.Camera,
  size: { width: number; height: number },
  opacity: number,
  align: [number, number] = [0, 0],
) {
  if (!el) return;
  if (opacity < 0.01) {
    if (el.style.opacity !== "0") el.style.opacity = "0";
    return;
  }
  tmp.set(local[0], local[1], local[2]);
  object.localToWorld(tmp);
  tmp.project(camera);
  const x = (tmp.x * 0.5 + 0.5) * size.width;
  const y = (-tmp.y * 0.5 + 0.5) * size.height;
  el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(${align[0]}%, ${align[1]}%)`;
  el.style.opacity = String(opacity);
}
