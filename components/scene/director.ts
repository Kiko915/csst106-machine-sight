import { story } from "@/lib/scroll/state";
import { prefersReducedMotion } from "@/lib/useReducedMotion";
import { CH } from "@/components/home/chapters";
import { clamp01, damp, elerp, lerp, range, smooth, smootherRange } from "./math";
import { CFA_Z1 } from "./camera/layout";

/**
 * The director turns scroll position and route into concrete numbers for the
 * scene: camera pose, explode amount, which Pixel Field states to blend, and
 * overlay weights. It runs once per frame before the scene components read
 * `ctl`. Nothing here touches React.
 */

export const ctl = {
  /** Scene clock for idle motion; frozen at 0 under prefers-reduced-motion */
  time: 0,
  reduced: false,
  cam: {
    opacity: 0,
    rotX: 0.32,
    rotY: -0.7,
    /** Screen-space roll; portrait screens stand the exploded view upright */
    rotZ: 0,
    scale: 0.95,
    posX: 0,
    posY: -0.3,
    focusZ: 0.6,
    explode: 0,
    aperture: 0.6,
    /** Opacity of everything except the sensor stack, for the fly-in */
    othersFade: 1,
    hoverable: false,
  },
  field: {
    opacity: 0,
    from: 0,
    to: 0,
    mix: 0,
    demosaic: 1,
    flatten: 0,
    posX: 0,
    posY: 0,
    scale: 1,
  },
  ov: {
    /** Blend weight of each state 0..7, for overlay visibility */
    w: [1, 0, 0, 0, 0, 0, 0, 0],
    /** Progress through the current lab chapter, 0..1 */
    local: 0,
  },
};

/** Largest field scale that fits the viewport width */
let fit = 1;
/** Phone-like portrait viewport */
let portrait = false;

const target = {
  camOpacity: 0,
  fieldOpacity: 0,
  fieldPosX: 0,
  fieldPosY: 0,
  fieldScale: 1,
  camPosX: 0,
};

/** Visible height of the z = 0 plane for the fixed camera (z 10, fov 35) */
const VISIBLE_H = 2 * 10 * Math.tan((35 / 2) * (Math.PI / 180));
const FIELD_WIDTH = 7.2;

export function direct(clock: number, dt: number, aspect: number) {
  const wide = aspect > 1.15;
  ctl.reduced = prefersReducedMotion();
  ctl.time = ctl.reduced ? 0 : clock;
  const time = ctl.time;
  fit = Math.min(1, (VISIBLE_H * aspect * 0.94) / FIELD_WIDTH);
  portrait = aspect < 0.85;

  if (story.mode === "home") {
    story.value = ctl.reduced ? story.target : damp(story.value, story.target, 5, dt);
    directHome(story.value, time, wide);
  } else if (story.mode === "lab") {
    directLab(time, wide);
  } else {
    directPage(time, wide);
  }

  // Smooth the values that jump when the route changes
  const c = ctl.cam;
  const f = ctl.field;
  c.opacity = damp(c.opacity, target.camOpacity, 6, dt);
  c.posX = damp(c.posX, target.camPosX, 4, dt);
  f.opacity = damp(f.opacity, target.fieldOpacity, 8, dt);
  f.posX = damp(f.posX, target.fieldPosX, 4, dt);
  f.posY = damp(f.posY, target.fieldPosY, 4, dt);
  f.scale = damp(f.scale, target.fieldScale, 4, dt);
}

function directHome(s: number, time: number, wide: boolean) {
  const c = ctl.cam;
  const f = ctl.field;

  // Camera: hero, then turn side-on and explode, then fly into the sensor
  const a = clamp01(s - CH.anatomy);
  const b = clamp01(s - CH.photons);

  const turn = smootherRange(a, 0, 0.24);
  const late = smootherRange(a, 0.62, 1);
  const into = smootherRange(b, 0, 0.38);

  const heroRotY = -0.72 + 0.22 * clamp01(s) + Math.sin(time * 0.3) * 0.04;
  let rotY = lerp(heroRotY, -Math.PI / 2 + 0.1, turn);
  rotY = lerp(rotY, -Math.PI / 2 + 0.6, late);
  let rotX = lerp(0.3, 0.16, turn);
  rotX = lerp(rotX, 0.32, late);

  c.rotY = lerp(rotY, 0, into);
  c.rotX = lerp(rotX, 0, into);
  // On portrait screens the exploded view runs top to bottom, lens first,
  // which uses the tall viewport instead of shrinking a row to fit its width
  c.rotZ = portrait ? -Math.PI / 2 * turn * (1 - into) : 0;
  const heroScale = wide ? 0.66 : portrait ? Math.min(0.5, fit * 0.86) : 0.5;
  const explodedScale = wide ? 0.4 : portrait ? (VISIBLE_H * 0.7) / 18.5 : 0.26;
  const baseScale = lerp(heroScale, explodedScale, turn);
  c.scale = into > 0 ? elerp(baseScale, 6 * fit, into) : baseScale;
  c.posY = lerp(lerp(wide ? -0.55 : -0.2, portrait ? 0.62 : -0.05, turn), 0, into);
  target.camPosX = 0;
  c.focusZ = lerp(lerp(0.55, 0.6, turn), CFA_Z1, into);
  c.explode = smootherRange(a, 0.16, 0.6);
  c.aperture = 0.55 + 0.45 * Math.cos(a * Math.PI * 4);
  c.othersFade = 1 - smootherRange(b, 0.06, 0.24);
  c.hoverable = s > CH.anatomy + 0.55 && s < CH.photons + 0.05;
  target.camOpacity = 1 - smootherRange(b, 0.32, 0.44);

  // Pixel Field
  target.fieldOpacity = smootherRange(b, 0.34, 0.46) * (1 - smootherRange(s, CH.index, CH.index + 0.16));
  f.demosaic = smootherRange(b, 0.52, 0.82);
  // The field starts exactly where the zoomed sensor was, then settles to a
  // smaller size and slides away from whichever side the chapter text is on.
  const settled = s > CH.photons + 0.55;
  const labChapter = Math.floor(s - CH.firstLab);
  const textLeft = labChapter % 2 === 0;
  target.fieldScale = settled && wide ? Math.min(fit, 0.76) : fit;
  const inLabs = s >= CH.firstLab && s < CH.index;
  target.fieldPosX = wide && inLabs ? (textLeft ? 1.05 : -1.05) : 0;
  // Portrait: chapter text sits at the bottom or the top, so the field moves
  // to the other half of the screen
  target.fieldPosY = portrait && inLabs ? (textLeft ? 1.0 : -1.15) : 0;

  const w = ctl.ov.w;
  w.fill(0);

  if (s < CH.firstLab) {
    f.from = 0;
    f.to = 0;
    f.mix = 1;
    w[0] = 1;
    ctl.ov.local = 0;
  } else if (s < CH.index) {
    const coord = s - CH.firstLab; // 0..7
    const i = Math.floor(coord);
    const frac = coord - i;
    const to = i + 1;
    const from = i;
    const mixRaw = smooth(range(frac, 0, 0.3));
    // Reduced motion: swap states instead of flying particles between them
    const mix = ctl.reduced ? (mixRaw > 0.5 ? 1 : 0) : mixRaw;
    f.from = from;
    f.to = to;
    f.mix = mix;
    w[from] = 1 - mix;
    w[to] = mix;
    ctl.ov.local = frac;
  } else {
    const mix = smooth(range(s - CH.index, 0, 0.35));
    f.from = 7;
    f.to = 0;
    f.mix = mix;
    w[7] = 1 - mix;
    w[0] = mix;
    ctl.ov.local = 1;
  }
  f.flatten = ctl.field.to === 5 ? smootherRange(ctl.ov.local, 0.4, 0.58) : 0;
  // The two-view matching chapter is wider than the image; shrink it to fit
  // narrow screens
  if (portrait && f.to === 4) target.fieldScale *= 0.8;
}

function directLab(time: number, wide: boolean) {
  const c = ctl.cam;
  const f = ctl.field;
  target.camOpacity = 0;
  c.hoverable = false;
  c.othersFade = 1;
  c.explode = 0;

  const state = story.labIndex + 1;
  f.from = state;
  f.to = state;
  f.mix = 1;
  f.demosaic = 1;
  f.flatten = 0;
  ctl.ov.w.fill(0);
  ctl.ov.w[state] = 1;
  ctl.ov.local = 0.82;

  target.fieldOpacity = 1 - smootherRange(story.labHeroOut, 0.15, 0.8);
  target.fieldPosX = wide ? 2.45 : 0;
  target.fieldPosY = wide ? -0.2 : -0.55;
  target.fieldScale = wide ? 0.6 : Math.min(0.45, fit * 0.85);
  void time;
}

function directPage(time: number, wide: boolean) {
  const c = ctl.cam;
  target.camOpacity = story.footerVisible ? 0 : 0.5;
  target.fieldOpacity = 0;
  c.rotX = 0.3;
  c.rotY = -0.6 + time * 0.12;
  c.rotZ = 0;
  c.scale = wide ? 0.5 : 0.32;
  c.posY = wide ? -0.4 : 1.4;
  target.camPosX = wide ? 3.1 : 0;
  c.focusZ = 0.55;
  c.explode = 0;
  c.othersFade = 1;
  c.hoverable = false;
}
