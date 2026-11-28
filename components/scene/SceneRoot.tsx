"use client";

import { Suspense, useEffect } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { gsap } from "gsap";
import { story, useUI } from "@/lib/scroll/state";
import { ctl, direct } from "./director";
import { VisionCamera } from "./camera/VisionCamera";
import { PixelField } from "./field/PixelField";

/**
 * Rendering runs on demand: the GSAP ticker requests a frame whenever any 3D
 * content can be on screen, and stops once a lab page has scrolled past its
 * hero or the footer pile is showing, so those get the GPU to themselves.
 */
function FrameDriver() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const tick = () => {
      const hidden = ctl.field.opacity < 0.01 && ctl.cam.opacity < 0.01;
      const idle = hidden && ((story.mode === "lab" && story.labHeroOut >= 0.99) || story.footerVisible);
      if (!idle) invalidate();
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [invalidate]);
  return null;
}

function Director() {
  const size = useThree((s) => s.size);
  // Priority -1 runs before the scene components read ctl this frame
  useFrame((state, dt) => direct(state.clock.elapsedTime, Math.min(dt, 0.1), size.width / size.height), -1);
  return null;
}

export default function SceneRoot() {
  const setSceneReady = useUI((s) => s.setSceneReady);

  return (
    <Canvas
      flat
      dpr={[1, 1.5]}
      frameloop="demand"
      camera={{ position: [0, 0, 10], fov: 35, near: 0.1, far: 100 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      eventSource={typeof document !== "undefined" ? document.body : undefined}
      eventPrefix="client"
      onCreated={(state) => {
        setSceneReady();
        if (process.env.NODE_ENV !== "production") (window as unknown as { __r3f: unknown }).__r3f = state;
      }}
      onPointerMissed={(e) => {
        // A tap on empty space dismisses a part callout opened by tapping
        if ((e as PointerEvent).pointerType !== "mouse") useUI.getState().setHoveredPart(null);
      }}
      fallback={null}
    >
      <FrameDriver />
      <Director />
      <Suspense fallback={null}>
        <VisionCamera />
      </Suspense>
      {/* The field waits for its photo without holding up the camera */}
      <Suspense fallback={null}>
        <PixelField />
      </Suspense>
    </Canvas>
  );
}
