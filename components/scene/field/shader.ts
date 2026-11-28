import { FIELD_H, FIELD_W, S1, S2, S3, S4A, S4B, S5, S7 } from "./transforms";
import { KMEANS_K } from "./fieldData";

const f = (n: number) => (Number.isInteger(n) ? `${n}.0` : `${n}`);

/**
 * Pixel Field vertex shader.
 *
 * Every point is one pixel of the source image (times four layers, used by
 * the channel and matching chapters). The shader computes where that pixel
 * sits in two states, `uFrom` and `uTo`, and blends between them with a
 * per-point stagger so the morph reads as particles flying rather than a
 * rigid cross-fade.
 *
 * States: 0 image, 1 channels, 2 edge heightmap, 3 histogram, 4 feature
 * matching, 5 RGB point cloud (PCA), 6 detection, 7 segmentation.
 */
export function vertexShader(fieldW: number, fieldH: number) {
  return /* glsl */ `
uniform float uFrom;
uniform float uTo;
uniform float uMix;
uniform float uTime;
uniform float uSize;
uniform float uPixelRatio;
uniform float uDemosaic;
uniform float uFlatten;
uniform vec3 uMean;
uniform vec3 uE3;
uniform vec3 uAccent;

attribute vec2 aUv;
attribute vec3 aColor;
attribute float aLum;
attribute float aEdge;
attribute vec3 aHist;
attribute float aCluster;
attribute vec3 aCColor;
attribute float aLayer;
attribute float aRand;

varying vec3 vColor;
varying float vAlpha;

vec3 rotX(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); }
vec3 rotY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); }
vec3 rotZ(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z); }

vec3 basePos() { return vec3((aUv.x - 0.5) * ${f(FIELD_W)}, (0.5 - aUv.y) * ${f(FIELD_H)}, 0.0); }

void evalState(int s, out vec3 pos, out vec3 col, out float alpha) {
  vec3 b = basePos();
  float isL0 = 1.0 - step(0.5, aLayer);
  vec3 gray = vec3(aLum);

  if (s == 0) {
    float px = floor(aUv.x * ${f(fieldW)});
    float py = floor(aUv.y * ${f(fieldH)});
    float ex = mod(px, 2.0);
    float ey = mod(py, 2.0);
    float isR = (1.0 - ex) * (1.0 - ey);
    float isB = ex * ey;
    float isG = 1.0 - isR - isB;
    vec3 bayer = vec3(aColor.r * isR, aColor.g * isG, aColor.b * isB) * 1.35;
    pos = b;
    col = mix(bayer, aColor, uDemosaic);
    alpha = isL0;
  } else if (s == 1) {
    vec3 p = rotY(b * ${f(S1.scale)}, ${f(S1.rotY)});
    p.x += (aLayer - 1.5) * ${f(S1.spacing)};
    pos = p;
    if (aLayer < 0.5) col = vec3(aColor.r, aColor.r * 0.12, aColor.r * 0.08);
    else if (aLayer < 1.5) col = vec3(aColor.g * 0.1, aColor.g, aColor.g * 0.2);
    else if (aLayer < 2.5) col = vec3(aColor.b * 0.15, aColor.b * 0.35, aColor.b * 1.1);
    else col = gray;
    alpha = 1.0;
  } else if (s == 2) {
    vec3 p = vec3(b.xy * ${f(S2.scale)}, aLum * ${f(S2.height)});
    pos = rotX(p, ${f(S2.tilt)});
    float e = smoothstep(0.22, 0.55, aEdge);
    col = mix(gray * 0.3, uAccent, e);
    alpha = isL0;
  } else if (s == 3) {
    vec3 p = vec3((aHist.x - 0.5) * ${f(S3.width)}, aHist.y * ${f(S3.height)} - ${f(S3.height / 2)}, (aHist.z - 0.5) * ${f(S3.depth)});
    p = rotY(p, ${f(S3.rotY)});
    pos = rotX(p, ${f(S3.rotX)}) + vec3(0.0, ${f(S3.y)}, 0.0);
    col = mix(gray, aColor, 0.35);
    alpha = isL0;
  } else if (s == 4) {
    if (aLayer < 0.5) {
      vec3 p = rotY(b * ${f(S4A.scale)}, ${f(S4A.rotY)});
      pos = p + vec3(${f(S4A.x)}, ${f(S4A.y)}, 0.0);
    } else {
      vec3 p = rotZ(b * ${f(S4B.scale)}, ${f(S4B.rotZ)});
      p = rotY(p, ${f(S4B.rotY)});
      pos = p + vec3(${f(S4B.x)}, ${f(S4B.y)}, 0.0);
    }
    col = gray * 0.5;
    alpha = 1.0 - step(1.5, aLayer);
  } else if (s == 5) {
    vec3 p = (aColor - uMean) * ${f(S5.scale)};
    p -= dot(p, uE3) * uE3 * uFlatten;
    p = rotY(p, ${f(S5.rotY0)} + uTime * ${f(S5.spin)});
    pos = rotX(p, ${f(S5.rotX)});
    col = aColor;
    alpha = isL0;
  } else if (s == 6) {
    pos = b;
    col = aColor * 0.82;
    alpha = isL0;
  } else {
    vec3 p = b * ${f(S7.scale)};
    p.z = (aCluster - ${f((KMEANS_K - 1) / 2)}) * ${f(S7.spacing)};
    p = rotY(p, ${f(S7.rotY)});
    pos = rotX(p, ${f(S7.rotX)});
    col = aCColor * 1.08;
    alpha = isL0;
  }
}

void main() {
  vec3 p0; vec3 c0; float a0;
  vec3 p1; vec3 c1; float a1;
  evalState(int(uFrom + 0.5), p0, c0, a0);
  evalState(int(uTo + 0.5), p1, c1, a1);

  float m = clamp(uMix * 1.6 - aRand * 0.6, 0.0, 1.0);
  m = m * m * (3.0 - 2.0 * m);

  vec3 pos = mix(p0, p1, m);
  vColor = mix(c0, c1, m);
  vAlpha = mix(a0, a1, m);

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * uPixelRatio * (10.0 / -mv.z);
}
`;
}

export const fragmentShader = /* glsl */ `
uniform float uOpacity;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  if (max(abs(c.x), abs(c.y)) > 0.42) discard;
  float a = vAlpha * uOpacity;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor, a);
}
`;
