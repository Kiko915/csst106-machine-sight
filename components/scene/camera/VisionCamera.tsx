"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useUI } from "@/lib/scroll/state";
import { ctl } from "../director";
import { calloutAnchor } from "../anchor";
import { COLORS, clamp01, lerp, smooth } from "../math";
import { PARTS, type PartId, type PartInfo } from "./layout";
import { bayerTexture, buildPart, dieGrid, IRIS_PIVOT } from "./geometry";

/**
 * The procedural industrial camera, drawn as hidden-line line art: every
 * part is a dark fill that occludes what is behind it, plus its hard edges
 * as 1px lines. The director drives pose, explode and fades; hovering a part
 * in the exploded view turns it infrared red and opens a callout.
 */

type PartRuntime = {
  info: PartInfo;
  group: THREE.Group;
  fill: THREE.MeshBasicMaterial;
  line: THREE.LineBasicMaterial;
  extra?: THREE.MeshBasicMaterial;
  stagger: number;
};

const BG = new THREE.Color(COLORS.bg);
const INK = new THREE.Color(COLORS.ink);
const ACCENT = new THREE.Color(COLORS.accent);
const IRIS_BLADES = 7;

export function VisionCamera() {
  const roll = useRef<THREE.Group>(null);
  const outer = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const runtimes = useRef<Partial<Record<PartId, PartRuntime>>>({});
  const blades = useRef<THREE.Group[]>([]);
  const setHovered = useUI((s) => s.setHoveredPart);
  const { camera, size } = useThree();
  const tmp = useMemo(() => new THREE.Vector3(), []);

  // Stagger explode so the outermost parts lead
  const zs = PARTS.map((p) => Math.abs(p.z1 - p.z0));
  const maxTravel = Math.max(...zs);

  useFrame(() => {
    const c = ctl.cam;
    const r = roll.current;
    const o = outer.current;
    const i = inner.current;
    if (!r || !o || !i) return;

    r.visible = c.opacity > 0.01;
    if (!r.visible) {
      calloutAnchor.visible = false;
      return;
    }
    r.position.set(c.posX, c.posY, 0);
    r.rotation.set(0, 0, c.rotZ);
    o.rotation.set(c.rotX, c.rotY, 0, "XYZ");
    o.scale.setScalar(c.scale);
    i.position.set(0, 0, -c.focusZ);

    const hovered = useUI.getState().hoveredPart as PartId | null;
    if (hovered && !c.hoverable) setHovered(null);

    for (const rt of Object.values(runtimes.current)) {
      if (!rt) continue;
      const e = smooth(clamp01((c.explode * 1.35 - rt.stagger * 0.35) / 1));
      rt.group.position.z = lerp(rt.info.z0, rt.info.z1, e);

      const fade = rt.info.sensorStack ? 1 : c.othersFade;
      const isHot = hovered === rt.info.id;
      const dim = hovered && !isHot ? 0.35 : 1;
      const alpha = c.opacity * fade;
      rt.group.visible = alpha > 0.01;
      rt.fill.opacity = alpha;
      rt.line.opacity = alpha * dim;
      rt.line.color.copy(isHot ? ACCENT : INK);
      if (rt.extra) rt.extra.opacity = alpha * 0.85;
    }

    // Iris blades swing about their pivots
    const swing = -(1 - c.aperture) * 0.85;
    for (const b of blades.current) if (b) b.rotation.z = swing;

    // Callout anchor for the hovered part
    const hot = hovered ? runtimes.current[hovered] : undefined;
    if (hot && c.hoverable) {
      hot.group.getWorldPosition(tmp);
      tmp.project(camera);
      calloutAnchor.x = (tmp.x * 0.5 + 0.5) * size.width;
      calloutAnchor.y = (-tmp.y * 0.5 + 0.5) * size.height;
      calloutAnchor.visible = true;
    } else {
      calloutAnchor.visible = false;
    }
  });

  const register = (info: PartInfo, rt: Omit<PartRuntime, "info" | "stagger"> | null) => {
    if (!rt) {
      delete runtimes.current[info.id];
      return;
    }
    runtimes.current[info.id] = {
      ...rt,
      info,
      stagger: 1 - Math.abs(info.z1 - info.z0) / maxTravel,
    };
  };

  return (
    <group ref={roll}>
      <group ref={outer}>
        <group ref={inner}>
          {PARTS.map((info) => (
            <Part key={info.id} info={info} register={register} blades={blades} />
          ))}
        </group>
      </group>
    </group>
  );
}

function Part({
  info,
  register,
  blades,
}: {
  info: PartInfo;
  register: (info: PartInfo, rt: Omit<PartRuntime, "info" | "stagger"> | null) => void;
  blades: React.RefObject<THREE.Group[]>;
}) {
  const group = useRef<THREE.Group>(null);
  const setHovered = useUI((s) => s.setHoveredPart);

  const { geometry, edges, fill, line, extraMat, extraLines } = useMemo(() => {
    const geometry = buildPart(info.id);
    const edges = new THREE.EdgesGeometry(geometry, info.threshold);
    const fill = new THREE.MeshBasicMaterial({
      color: BG,
      transparent: true,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const line = new THREE.LineBasicMaterial({ color: INK, transparent: true });
    let extraMat: THREE.MeshBasicMaterial | undefined;
    let extraLines: THREE.BufferGeometry | undefined;
    if (info.id === "cfa") {
      extraMat = new THREE.MeshBasicMaterial({ map: bayerTexture(), transparent: true, side: THREE.DoubleSide });
      extraLines = dieGrid(16, 12, 1.25, 0.94, 0.002);
    }
    if (info.id === "sensor") extraLines = dieGrid(20, 15, 1.25, 0.94, 0.142);
    return { geometry, edges, fill, line, extraMat, extraLines };
  }, [info.id, info.threshold]);

  useEffect(() => {
    if (group.current) register(info, { group: group.current, fill, line, extra: extraMat });
    return () => register(info, null);
  }, [info, fill, line, extraMat, register]);

  useEffect(
    () => () => {
      geometry.dispose();
      edges.dispose();
      fill.dispose();
      line.dispose();
      extraMat?.map?.dispose();
      extraMat?.dispose();
      extraLines?.dispose();
    },
    [geometry, edges, fill, line, extraMat, extraLines],
  );

  // Mouse: hover shows the callout. Touch has no hover, so a tap toggles it
  // instead (and a tap on empty space clears it, see SceneRoot).
  const isMouse = (e: ThreeEvent<PointerEvent | MouseEvent>) =>
    ((e.nativeEvent as PointerEvent).pointerType ?? "mouse") === "mouse";
  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (isMouse(e) && ctl.cam.hoverable) setHovered(info.id);
  };
  const onOut = (e: ThreeEvent<PointerEvent>) => {
    if (isMouse(e) && useUI.getState().hoveredPart === info.id) setHovered(null);
  };
  const onTap = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (isMouse(e) || !ctl.cam.hoverable) return;
    setHovered(useUI.getState().hoveredPart === info.id ? null : info.id);
  };

  if (info.id === "iris") {
    return (
      <group ref={group} position-z={info.z0}>
        {Array.from({ length: IRIS_BLADES }, (_, k) => (
          <group key={k} rotation-z={(k / IRIS_BLADES) * Math.PI * 2} position-z={k * 0.004}>
            <group
              position={[IRIS_PIVOT[0], IRIS_PIVOT[1], 0]}
              ref={(el) => {
                if (el && blades.current) blades.current[k] = el;
              }}
            >
              <group position={[-IRIS_PIVOT[0], -IRIS_PIVOT[1], 0]}>
                <mesh geometry={geometry} material={fill} onPointerOver={onOver} onPointerOut={onOut} onClick={onTap} />
                <lineSegments geometry={edges} material={line} />
              </group>
            </group>
          </group>
        ))}
      </group>
    );
  }

  return (
    <group ref={group} position-z={info.z0}>
      <mesh geometry={geometry} material={extraMat ?? fill} onPointerOver={onOver} onPointerOut={onOut} onClick={onTap} />
      <lineSegments geometry={edges} material={line} />
      {extraLines ? <lineSegments geometry={extraLines} material={line} /> : null}
    </group>
  );
}
