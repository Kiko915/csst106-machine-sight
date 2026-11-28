"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  BallCollider,
  CuboidCollider,
  CylinderCollider,
  Physics,
  RigidBody,
  type RapierRigidBody,
} from "@react-three/rapier";
import { DROP_COLORS, getDropDefs, pickDef, type DropDef } from "./objects";

type Item = {
  id: number;
  def: DropDef;
  position: [number, number, number];
  rotation: [number, number, number];
  spin: [number, number, number];
};

export type DropInput = {
  /** Pointer in canvas space, -1..1 on both axes, or null when outside */
  pointer: React.RefObject<{ x: number; y: number } | null>;
  /** Horizontal positions (-1..1) of requested extra drops */
  queue: React.RefObject<number[]>;
};

type Props = DropInput & {
  active: boolean;
  visible: boolean;
  reduced: boolean;
  compact: boolean;
};

const FLOOR_LIFT = 1.0;
const DEPTH = 1.5;

function mulberry(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A new falling object above the view, at a random or given x. */
function createItem(defs: DropDef[], r: () => number, id: number, w: number, h: number, x?: number): Item {
  return {
    id,
    def: pickDef(defs, r),
    position: [x ?? (r() - 0.5) * (w - 1.6), h / 2 + 1 + r() * 2.5, (r() - 0.5) * DEPTH],
    rotation: [r() * Math.PI * 2, r() * Math.PI * 2, r() * Math.PI * 2],
    spin: [(r() - 0.5) * 6, (r() - 0.5) * 6, (r() - 0.5) * 6],
  };
}

/** Shared materials: one fill per color, one line material per tone. */
function useMaterials() {
  return useMemo(() => {
    const fills = new Map<string, THREE.MeshBasicMaterial>();
    const fill = (color: string) => {
      let m = fills.get(color);
      if (!m) {
        m = new THREE.MeshBasicMaterial({
          color,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        });
        fills.set(color, m);
      }
      return m;
    };
    const lines = {
      ink: new THREE.LineBasicMaterial({ color: DROP_COLORS.ink }),
      accent: new THREE.LineBasicMaterial({ color: DROP_COLORS.accent }),
    };
    return { fill, lines };
  }, []);
}

function Dropped({ item, materials }: { item: Item; materials: ReturnType<typeof useMaterials> }) {
  const { def } = item;
  const thin = def.kind === "bbox" || def.kind === "keypoint";
  return (
    <RigidBody
      colliders={false}
      position={item.position}
      rotation={item.rotation}
      angularVelocity={item.spin}
      linearVelocity={[0, -3, 0]}
      ccd={thin}
      friction={0.8}
      restitution={0.12}
      linearDamping={0.05}
      angularDamping={0.2}
    >
      {def.colliders.map((c, i) =>
        c.type === "cuboid" ? (
          <CuboidCollider key={i} args={c.half} position={c.offset} />
        ) : (
          <CylinderCollider
            key={i}
            args={[c.halfHeight, c.radius]}
            position={c.offset}
            rotation={c.alongZ ? [Math.PI / 2, 0, 0] : undefined}
          />
        ),
      )}
      {def.pieces.map((p, i) => (
        <mesh key={i} geometry={p.geometry} material={materials.fill(p.fill)} position={p.offset} />
      ))}
      <lineSegments geometry={def.lines} material={materials.lines[def.lineColor]} />
    </RigidBody>
  );
}

/** A hairline baseline under the pile, like the ground line of a drawing. */
function Ground({ width, y }: { width: number; y: number }) {
  const { geometry, material } = useMemo(() => {
    const pts: number[] = [-width / 2, y, DEPTH / 2, width / 2, y, DEPTH / 2];
    for (let i = 0; i <= 48; i++) {
      const x = -width / 2 + (i / 48) * width;
      pts.push(x, y, DEPTH / 2, x, y - (i % 8 === 0 ? 0.16 : 0.07), DEPTH / 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return { geometry: g, material: new THREE.LineBasicMaterial({ color: "#555555" }) };
  }, [width, y]);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  return <lineSegments geometry={geometry} material={material} />;
}

/** Invisible kinematic ball that follows the pointer and shoves the pile. */
function Pusher({ pointer, bounds }: { pointer: DropInput["pointer"]; bounds: { w: number; h: number } }) {
  const body = useRef<RapierRigidBody>(null);
  const pos = useRef(new THREE.Vector3(0, 100, 0));
  useFrame(() => {
    const p = pointer.current;
    const target = p ? new THREE.Vector3((p.x * bounds.w) / 2, (-p.y * bounds.h) / 2, 0.4) : new THREE.Vector3(0, 100, 0);
    if (p && pos.current.y > 50) pos.current.copy(target);
    pos.current.lerp(target, 0.35);
    body.current?.setNextKinematicTranslation(pos.current);
  });
  return (
    <RigidBody ref={body} type="kinematicPosition" colliders={false} position={[0, 100, 0]}>
      <BallCollider args={[0.5]} />
    </RigidBody>
  );
}

function World({ active, reduced, compact, pointer, queue }: Omit<Props, "visible">) {
  const viewport = useThree((s) => s.viewport);
  const w = viewport.width;
  const h = viewport.height;
  const floorY = -h / 2 + FLOOR_LIFT * (compact ? 1.8 : 1);
  const materials = useMaterials();
  const defs = useMemo(() => getDropDefs(), []);
  const initial = compact ? 20 : 44;
  const max = compact ? 32 : 70;

  const rand = useRef(mulberry(106));
  const nextId = useRef(1000);
  const make = (x?: number) => createItem(defs, rand.current, nextId.current++, w, h, x);

  // Reduced motion: no fall, the objects simply rest in a row on the floor
  const [items, setItems] = useState<Item[]>(() => {
    if (!reduced) return [];
    const r = mulberry(7);
    const count = compact ? 8 : 14;
    return Array.from({ length: count }, (_, i) => ({
      ...createItem(defs, r, i, w, h),
      position: [-w / 2 + 0.9 + (i * (w - 1.8)) / Math.max(1, count - 1), floorY + 0.45, 0] as [number, number, number],
      rotation: [0, (i % 3) * 0.6, 0] as [number, number, number],
      spin: [0, 0, 0] as [number, number, number],
    }));
  });

  // Initial cascade once the footer is on screen
  useEffect(() => {
    if (!active || reduced) return;
    let count = 0;
    const t = window.setInterval(() => {
      count += 1;
      setItems((list) => [...list, make()]);
      if (count >= initial) window.clearInterval(t);
    }, 85);
    return () => window.clearInterval(t);
    // make() reads refs and viewport; restarting on resize would re-drop
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, reduced, initial]);

  // Extra drops requested by clicks
  useFrame(() => {
    const q = queue.current;
    if (!q || q.length === 0 || reduced) return;
    const xs = q.splice(0, q.length);
    setItems((list) => {
      const next = [...list, ...xs.map((nx) => make(Math.max(-w / 2 + 0.8, Math.min(w / 2 - 0.8, (nx * w) / 2))))];
      return next.length > max ? next.slice(next.length - max) : next;
    });
  });

  return (
    <>
      {/* Floor, side walls, and front and back panes that keep the pile in view */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[w, 0.5, DEPTH + 1]} position={[0, floorY - 0.5, 0]} />
        <CuboidCollider args={[0.5, h * 2, DEPTH + 1]} position={[-w / 2 - 0.5, h, 0]} />
        <CuboidCollider args={[0.5, h * 2, DEPTH + 1]} position={[w / 2 + 0.5, h, 0]} />
        <CuboidCollider args={[w, h * 2, 0.5]} position={[0, h, -DEPTH / 2 - 0.9]} />
        <CuboidCollider args={[w, h * 2, 0.5]} position={[0, h, DEPTH / 2 + 0.9]} />
      </RigidBody>
      <Ground width={w} y={floorY} />
      {!reduced && !compact ? <Pusher pointer={pointer} bounds={{ w, h }} /> : null}
      {items.map((item) => (
        <Dropped key={item.id} item={item} materials={materials} />
      ))}
    </>
  );
}

export default function DropScene(props: Props) {
  return (
    <Canvas
      flat
      dpr={[1, 1.5]}
      frameloop={props.visible ? "always" : "never"}
      camera={{ position: props.compact ? [0, 2.2, 21] : [0, 1.4, 13], fov: 28, near: 0.1, far: 80 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ camera }) => camera.lookAt(0, 0, 0)}
    >
      <Suspense fallback={null}>
        <Physics gravity={[0, -14, 0]} paused={!props.visible || props.reduced}>
          <World active={props.active} reduced={props.reduced} compact={props.compact} pointer={props.pointer} queue={props.queue} />
        </Physics>
      </Suspense>
    </Canvas>
  );
}
