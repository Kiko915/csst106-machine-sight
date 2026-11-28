import type { LabProcessor } from "../types";
import { clahe, equalize, equalizeColor, grayToImage, histogram, stats, stretch, toGray } from "@/lib/cv/ops";
import { figure, histogramChart } from "@/lib/cv/draw";

/**
 * Lab 3: histogram equalization and contrast adjustment, following the lab
 * sheet: histogram, global equalization (cv2.equalizeHist), color
 * equalization on the luminance channel, linear contrast stretching, and
 * CLAHE (cv2.createCLAHE), each compared with its histogram.
 */
const hist: LabProcessor = (input, params) => {
  const clip = Number(params.clip);
  const tiles = Math.round(Number(params.tiles));
  const pct = Number(params.stretchPct);
  const space = params.space === "hsv" ? "hsv" : "yuv";

  const gray = toGray(input);
  const eq = equalize(gray.d);
  const cl = clahe(gray, clip, tiles);
  const st = stretch(gray.d, pct, pct);
  const color = equalizeColor(input, space);

  const img = (d: Uint8ClampedArray) => grayToImage({ w: gray.w, h: gray.h, d });
  const chart = (d: ArrayLike<number>, title: string) => histogramChart(histogram(d), { title, cdf: true, width: 360, height: 220 });

  const comparison = figure(
    [
      { title: "Original (grayscale)", image: img(gray.d) },
      { title: "Global equalization", image: img(eq) },
      { title: `CLAHE (clip ${clip}, ${tiles}x${tiles})`, image: img(cl) },
      { title: "Histogram: original", image: chart(gray.d, "") },
      { title: "Histogram: equalized", image: chart(eq, "") },
      { title: "Histogram: CLAHE", image: chart(cl, "") },
    ],
    { cols: 3, panelWidth: 440, title: "Lab 3: original, global equalization and CLAHE" },
  );

  const beforeAfter = figure(
    [
      { title: "Original", image: img(gray.d) },
      { title: "Equalized (cv2.equalizeHist)", image: img(eq) },
      { title: "Histogram before", image: chart(gray.d, "") },
      { title: "Histogram after", image: chart(eq, "") },
    ],
    { cols: 2, panelWidth: 480, title: "Part 1: histogram equalization" },
  );

  const contrast = figure(
    [
      { title: "Original", image: img(gray.d) },
      { title: `Contrast stretch (${st.lo} to ${st.hi} -> 0 to 255)`, image: img(st.data) },
      { title: "Histogram before", image: chart(gray.d, "") },
      { title: "Histogram after stretching", image: chart(st.data, "") },
    ],
    { cols: 2, panelWidth: 480, title: "Part 2: linear contrast adjustment" },
  );

  const colorFig = figure(
    [
      { title: "Original (color)", image: input },
      { title: `Equalized on ${space === "yuv" ? "Y of YUV" : "V of HSV"}`, image: color },
    ],
    { panelWidth: 480, title: "Color image: equalize luminance only" },
  );

  const s = (d: ArrayLike<number>) => {
    const v = stats(d);
    return `mean ${v.mean.toFixed(1)}, std ${v.std.toFixed(1)}, range ${v.min}-${v.max}`;
  };

  return {
    outputs: [
      { label: "Original | Equalized | CLAHE", image: comparison },
      { label: "Equalization before/after", image: beforeAfter },
      { label: "Contrast stretching", image: contrast },
      { label: "Color equalization", image: colorFig },
      { label: "Equalized", image: img(eq) },
      { label: "CLAHE", image: img(cl) },
      { label: "Stretched", image: img(st.data) },
    ],
    metrics: {
      Original: s(gray.d),
      Equalized: s(eq),
      CLAHE: s(cl),
      Stretched: s(st.data),
    },
  };
};

export default hist;
