"use client";

import { use, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { ctl } from "../director";
import { COLORS } from "../math";
import { getFieldData, type FieldData } from "./fieldData";
import { fragmentShader, vertexShader } from "./shader";
import { FIELD_W } from "./transforms";
import { FieldOverlays } from "./Overlays";

const LAYERS = 4;

function buildGeometry(d: FieldData) {
  const n = d.count * LAYERS;
  const position = new Float32Array(n * 3);
  const aUv = new Float32Array(n * 2);
  const aColor = new Float32Array(n * 3);
  const aLum = new Float32Array(n);
  const aEdge = new Float32Array(n);
  const aHist = new Float32Array(n * 3);
  const aCluster = new Float32Array(n);
  const aCColor = new Float32Array(n * 3);
  const aLayer = new Float32Array(n);
  const aRand = new Float32Array(n);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  for (let layer = 0; layer < LAYERS; layer++) {
    for (let p = 0; p < d.count; p++) {
      const i = layer * d.count + p;
      const x = p % d.width;
      const y = Math.floor(p / d.width);
      aUv[i * 2] = (x + 0.5) / d.width;
      aUv[i * 2 + 1] = (y + 0.5) / d.height;
      for (let k = 0; k < 3; k++) {
        aColor[i * 3 + k] = d.color[p * 3 + k];
        aHist[i * 3 + k] = d.hist[p * 3 + k];
        aCColor[i * 3 + k] = d.clusterColor[p * 3 + k];
      }
      aLum[i] = d.lum[p];
      aEdge[i] = d.edge[p];
      aCluster[i] = d.cluster[p];
      aLayer[i] = layer;
      aRand[i] = rand();
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(position, 3));
  g.setAttribute("aUv", new THREE.BufferAttribute(aUv, 2));
  g.setAttribute("aColor", new THREE.BufferAttribute(aColor, 3));
  g.setAttribute("aLum", new THREE.BufferAttribute(aLum, 1));
  g.setAttribute("aEdge", new THREE.BufferAttribute(aEdge, 1));
  g.setAttribute("aHist", new THREE.BufferAttribute(aHist, 3));
  g.setAttribute("aCluster", new THREE.BufferAttribute(aCluster, 1));
  g.setAttribute("aCColor", new THREE.BufferAttribute(aCColor, 3));
  g.setAttribute("aLayer", new THREE.BufferAttribute(aLayer, 1));
  g.setAttribute("aRand", new THREE.BufferAttribute(aRand, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50);
  return g;
}

/**
 * About 12k pixels of the hero photo (four layers deep) rendered as GPU
 * points. All motion between chapters happens in the vertex shader; this
 * component only feeds it uniforms from the director.
 */
export function PixelField() {
  const group = useRef<THREE.Group>(null);
  const { size, camera } = useThree();
  const compact = size.width < 768;
  const fw = compact ? 80 : 128;
  const fh = compact ? 60 : 96;

  // Suspends until the photo has loaded and been analyzed (cached promise)
  const data = use(getFieldData(fw, fh));
  const geometry = useMemo(() => buildGeometry(data), [data]);
  const material = useMemo(() => {
    const e3 = data.eigvec[2];
    return new THREE.ShaderMaterial({
      vertexShader: vertexShader(fw, fh),
      fragmentShader,
      transparent: true,
      depthWrite: true,
      uniforms: {
        uFrom: { value: 0 },
        uTo: { value: 0 },
        uMix: { value: 0 },
        uTime: { value: 0 },
        uSize: { value: 4 },
        uPixelRatio: { value: 1 },
        uOpacity: { value: 0 },
        uDemosaic: { value: 1 },
        uFlatten: { value: 0 },
        uMean: { value: new THREE.Vector3(...data.mean) },
        uE3: { value: new THREE.Vector3(e3[0], e3[1], e3[2]).normalize() },
        uAccent: { value: new THREE.Color(COLORS.accent) },
      },
    });
  }, [data, fw, fh]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame((state) => {
    const f = ctl.field;
    const g = group.current;
    if (!g) return;
    g.visible = f.opacity > 0.01;
    if (!g.visible) return;
    g.position.set(f.posX, f.posY, 0);
    g.scale.setScalar(f.scale);

    const u = material.uniforms;
    u.uFrom.value = f.from;
    u.uTo.value = f.to;
    u.uMix.value = f.mix;
    u.uTime.value = ctl.time;
    u.uOpacity.value = f.opacity;
    u.uDemosaic.value = f.demosaic;
    u.uFlatten.value = f.flatten;
    u.uPixelRatio.value = state.gl.getPixelRatio();

    // One image pixel should be ~86% of its grid cell on screen at z = 0
    const persp = camera as THREE.PerspectiveCamera;
    const visibleH = 2 * persp.position.z * Math.tan(THREE.MathUtils.degToRad(persp.fov / 2));
    const pxPerUnit = size.height / visibleH;
    u.uSize.value = (FIELD_W / fw) * pxPerUnit * 0.86 * f.scale;
  });

  return (
    <group ref={group}>
      <points geometry={geometry} material={material} frustumCulled={false} />
      <FieldOverlays data={data} />
    </group>
  );
}
