import type { LabProcessor } from "../types";
import { canny, fieldToImage, gaussianBlur, grayToImage, magnitude, sobel, toGray } from "@/lib/cv/ops";
import { figure } from "@/lib/cv/draw";

/**
 * Lab 2: Sobel and Canny edge detection, as in the lab sheet's program:
 * grayscale, GaussianBlur, Sobel x and y with ksize 3 combined by magnitude,
 * and Canny with thresholds 100 and 200, shown side by side.
 */
const edges: LabProcessor = (input, params) => {
  const ksize = Number(params.ksize) || 3;
  const low = Number(params.low);
  const high = Number(params.high);

  const gray = toGray(input);
  const blur = gaussianBlur(gray, ksize);

  const gx = sobel(blur, 1, 0);
  const gy = sobel(blur, 0, 1);
  const mag = magnitude(gx, gy);
  const sobelImg = fieldToImage(mag, "min-max");

  const c = canny(blur, Math.min(low, high), Math.max(low, high));
  const cannyImg = grayToImage({ w: gray.w, h: gray.h, d: c.edges });

  let edgePixels = 0;
  let weak = 0;
  let strong = 0;
  for (let i = 0; i < c.edges.length; i++) {
    if (c.edges[i]) edgePixels++;
    if (c.thresholded[i] === 255) strong++;
    else if (c.thresholded[i] === 128) weak++;
  }
  let magSum = 0;
  let magMax = 0;
  for (let i = 0; i < mag.d.length; i++) {
    magSum += mag.d[i];
    if (mag.d[i] > magMax) magMax = mag.d[i];
  }

  const stageThreshold = grayToImage({ w: gray.w, h: gray.h, d: c.thresholded });
  const stages = figure(
    [
      { title: "1. Gaussian blur", image: grayToImage(blur) },
      { title: "2. Gradient |Gx| + |Gy|", image: fieldToImage(c.magnitude, "min-max") },
      { title: "3. Non-maximum suppression", image: fieldToImage(c.suppressed, "min-max") },
      { title: `4. Double threshold (${low}, ${high})`, image: stageThreshold, caption: "white strong, gray weak" },
      { title: "5. Hysteresis (final edges)", image: cannyImg },
    ],
    { cols: 3, panelWidth: 400, title: "Canny edge detector stages" },
  );

  const sideBySide = figure(
    [
      { title: "Original Image", image: grayToImage(gray) },
      { title: "Sobel Edge Detection", image: sobelImg },
      { title: "Canny Edge Detection", image: cannyImg },
    ],
    { panelWidth: 480 },
  );

  const total = gray.w * gray.h;
  return {
    outputs: [
      { label: "Original | Sobel | Canny", image: sideBySide },
      { label: "Sobel magnitude", image: sobelImg },
      { label: "Canny edges", image: cannyImg },
      { label: "Sobel x", image: fieldToImage(gx) },
      { label: "Sobel y", image: fieldToImage(gy) },
      { label: "Blurred", image: grayToImage(blur) },
      { label: "Canny stages", image: stages },
    ],
    metrics: {
      "Blur kernel": `${ksize} x ${ksize}`,
      "Canny thresholds": `${Math.min(low, high)} / ${Math.max(low, high)}`,
      "Canny edge pixels": `${edgePixels} (${((edgePixels / total) * 100).toFixed(2)}%)`,
      "Strong candidates": strong,
      "Weak candidates": weak,
      "Weak kept by hysteresis": Math.max(0, edgePixels - strong),
      "Sobel mean magnitude": (magSum / total).toFixed(1),
      "Sobel max magnitude": magMax.toFixed(0),
    },
  };
};

export default edges;
