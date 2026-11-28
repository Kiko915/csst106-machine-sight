import type { LabProcessor } from "../types";

/** Grayscale or single channel view with gain and inversion. */
const preview: LabProcessor = (input, params) => {
  const { width, height, data } = input;
  const out = new ImageData(width, height);
  const o = out.data;
  const gain = Number(params.gain ?? 1);
  const invert = Boolean(params.invert);
  const channel = String(params.channel ?? "gray");

  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    let v = channel === "r" ? r : channel === "g" ? g : channel === "b" ? b : 0.299 * r + 0.587 * g + 0.114 * b;
    v = Math.min(255, v * gain);
    if (invert) v = 255 - v;
    sum += v;
    o[i] = o[i + 1] = o[i + 2] = v;
    o[i + 3] = 255;
  }

  const label = channel === "gray" ? "Grayscale" : `${channel.toUpperCase()} channel`;
  return {
    outputs: [
      { label, image: out },
      { label: "Input copy", image: new ImageData(new Uint8ClampedArray(data), width, height) },
    ],
    metrics: { "Mean intensity": (sum / (width * height)).toFixed(1) },
  };
};

export default preview;
