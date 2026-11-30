import type { LabModuleDef } from "../types";

/**
 * Workbench module definitions, one per lab. Defaults follow the values in
 * each lab sheet (for example Canny 100/200, Hessian threshold 400, PCA with
 * 150 whitened components, confidence 0.25).
 */

export const PREVIEW_MODULE: LabModuleDef = {
  id: "preview",
  title: "Input preview",
  description: "Shows the input, its grayscale and one channel.",
  placeholder: true,
  params: [
    {
      kind: "select",
      key: "channel",
      label: "Channel",
      default: "gray",
      options: [
        { value: "gray", label: "Gray" },
        { value: "r", label: "R" },
        { value: "g", label: "G" },
        { value: "b", label: "B" },
      ],
    },
    { kind: "slider", key: "gain", label: "Gain", min: 0.25, max: 3, step: 0.05, default: 1, unit: "×" },
    { kind: "toggle", key: "invert", label: "Invert", default: false },
  ],
};

const LAB_MODULES: Partial<Record<string, LabModuleDef>> = {
  images: {
    id: "images",
    title: "Image manipulation",
    description: "Shape, BGR channels, grayscale, pixel access and editing, crop, resize and rotate.",
    defaultView: "output",
    params: [
      { kind: "slider", key: "px", label: "Pixel x", min: 0, max: 100, step: 1, default: 62, unit: "%" },
      { kind: "slider", key: "py", label: "Pixel y", min: 0, max: 100, step: 1, default: 58, unit: "%" },
      {
        kind: "select",
        key: "color",
        label: "New pixel color",
        default: "red",
        options: [
          { value: "red", label: "Red" },
          { value: "green", label: "Green" },
          { value: "blue", label: "Blue" },
          { value: "white", label: "White" },
          { value: "black", label: "Black" },
        ],
      },
      { kind: "slider", key: "patch", label: "Changed block size", min: 1, max: 31, step: 2, default: 15, unit: " px" },
      { kind: "slider", key: "cropX", label: "Crop x", min: 0, max: 90, step: 1, default: 38, unit: "%" },
      { kind: "slider", key: "cropY", label: "Crop y", min: 0, max: 90, step: 1, default: 33, unit: "%" },
      { kind: "slider", key: "cropW", label: "Crop width", min: 5, max: 100, step: 1, default: 40, unit: "%" },
      { kind: "slider", key: "cropH", label: "Crop height", min: 5, max: 100, step: 1, default: 45, unit: "%" },
      { kind: "slider", key: "scale", label: "Resize scale", min: 0.25, max: 2, step: 0.05, default: 0.5, unit: "×" },
      {
        kind: "select",
        key: "interp",
        label: "Interpolation",
        default: "bilinear",
        options: [
          { value: "nearest", label: "Nearest" },
          { value: "bilinear", label: "Bilinear" },
        ],
      },
      {
        kind: "select",
        key: "rotate",
        label: "Rotation",
        default: "cw",
        options: [
          { value: "cw", label: "90° CW" },
          { value: "ccw", label: "90° CCW" },
          { value: "180", label: "180°" },
        ],
      },
    ],
  },
  "edge-detection": {
    id: "edges",
    title: "Sobel and Canny",
    description: "Gaussian blur, Sobel x and y with magnitude, and the Canny detector.",
    defaultView: "output",
    params: [
      {
        kind: "select",
        key: "ksize",
        label: "Gaussian kernel",
        default: "3",
        options: [
          { value: "3", label: "3×3" },
          { value: "5", label: "5×5" },
          { value: "7", label: "7×7" },
        ],
      },
      { kind: "slider", key: "low", label: "Canny low threshold", min: 0, max: 255, step: 5, default: 100 },
      { kind: "slider", key: "high", label: "Canny high threshold", min: 0, max: 400, step: 5, default: 200 },
    ],
  },
  histogram: {
    id: "histogram",
    title: "Equalization and contrast",
    description: "Histogram, global equalization, luminance equalization, contrast stretching and CLAHE.",
    defaultView: "output",
    params: [
      { kind: "slider", key: "clip", label: "CLAHE clip limit", min: 0.5, max: 8, step: 0.5, default: 2 },
      { kind: "slider", key: "tiles", label: "CLAHE tile grid", min: 2, max: 16, step: 1, default: 8, unit: "×" },
      { kind: "slider", key: "stretchPct", label: "Stretch percentile", min: 0, max: 5, step: 0.5, default: 0, unit: "%" },
      {
        kind: "select",
        key: "space",
        label: "Color equalization",
        default: "yuv",
        options: [
          { value: "yuv", label: "YUV (Y)" },
          { value: "hsv", label: "HSV (V)" },
        ],
      },
    ],
  },
  "surf-feature-detection": {
    id: "surf",
    title: "SURF, U-SURF, SIFT and ORB",
    description: "Keypoints and matching against a rotated, scaled copy of the image.",
    defaultView: "output",
    note: "The second image is the input rotated and scaled, so every match is checked against the known transform. Features run on a 640 px copy.",
    params: [
      { kind: "slider", key: "hessian", label: "Hessian threshold", min: 100, max: 2000, step: 50, default: 400 },
      { kind: "toggle", key: "upright", label: "Show U-SURF (upright)", default: false },
      { kind: "slider", key: "angle", label: "Second image rotation", min: 0, max: 90, step: 5, default: 30, unit: "°" },
      { kind: "slider", key: "scale", label: "Second image scale", min: 0.5, max: 1.5, step: 0.05, default: 0.8, unit: "×" },
      { kind: "slider", key: "ratio", label: "Ratio test", min: 0.5, max: 0.95, step: 0.05, default: 0.75 },
      { kind: "toggle", key: "compare", label: "Compare with SIFT and ORB", default: true },
    ],
  },
  pca: {
    id: "eigenfaces",
    title: "Eigenfaces with an SVM",
    description: "PCA on LFW faces, then an RBF SVM on the projections.",
    input: "none",
    defaultView: "output",
    note: "Runs on Labeled Faces in the Wild (people with at least 70 images, resize 0.4, 80/20 split with random_state 42), loaded from this site.",
    params: [
      { kind: "slider", key: "components", label: "PCA components", min: 10, max: 200, step: 10, default: 150 },
      { kind: "toggle", key: "whiten", label: "Whitening", default: true },
      {
        kind: "select",
        key: "C",
        label: "SVM C",
        default: "1",
        options: [
          { value: "0.1", label: "0.1" },
          { value: "1", label: "1" },
          { value: "10", label: "10" },
          { value: "100", label: "100" },
        ],
      },
    ],
  },
  "yolov11-object-detection": {
    id: "yolo",
    title: "YOLOv11n detection",
    description: "Pre-trained YOLOv11n (COCO), the jeepney model trained in Parts 2 to 4, or your own trained model, running in the browser.",
    note: "Loads the 10 MB model on first run. Uses WebGPU when the browser supports it, otherwise WebAssembly. Defaults match Ultralytics predict() (confidence 0.25, IoU 0.7).",
    assets: [
      {
        key: "model",
        label: "Custom model (.onnx)",
        accept: ".onnx",
        help: "Export your trained best.pt with: yolo export model=best.pt format=onnx. Then choose Custom and list the class names.",
      },
    ],
    params: [
      {
        kind: "select",
        key: "model",
        label: "Model",
        default: "pretrained",
        options: [
          { value: "pretrained", label: "YOLOv11n" },
          { value: "jeepney", label: "YOLOv11n jeepney" },
          { value: "custom", label: "Custom" },
        ],
      },
      { kind: "slider", key: "conf", label: "Confidence threshold", min: 0.05, max: 0.95, step: 0.05, default: 0.25 },
      { kind: "slider", key: "iou", label: "NMS IoU threshold", min: 0.1, max: 0.9, step: 0.05, default: 0.7 },
      { kind: "text", key: "classes", label: "Custom class names", default: "", placeholder: "class1, class2, ..." },
    ],
  },
  segmentation: {
    id: "segmentation",
    title: "Segmentation techniques",
    description: "Otsu and adaptive thresholds, region growing, watershed, edge contours and DeepLabV3.",
    defaultView: "output",
    note: "Semantic segmentation downloads the 44 MB DeepLabV3 model the first time it is switched on.",
    params: [
      { kind: "toggle", key: "dark", label: "Objects darker than background", default: true },
      {
        kind: "select",
        key: "adaptive",
        label: "Adaptive method",
        default: "gaussian",
        options: [
          { value: "gaussian", label: "Gaussian" },
          { value: "mean", label: "Mean" },
        ],
      },
      { kind: "slider", key: "block", label: "Adaptive block size", min: 3, max: 51, step: 2, default: 31 },
      { kind: "slider", key: "C", label: "Adaptive C", min: 0, max: 20, step: 1, default: 2 },
      { kind: "slider", key: "seedX", label: "Region seed x", min: 0, max: 100, step: 1, default: 50, unit: "%" },
      { kind: "slider", key: "seedY", label: "Region seed y", min: 0, max: 100, step: 1, default: 50, unit: "%" },
      { kind: "slider", key: "tol", label: "Region tolerance", min: 2, max: 60, step: 1, default: 18 },
      { kind: "slider", key: "fg", label: "Watershed sure-foreground", min: 0.2, max: 0.9, step: 0.05, default: 0.5 },
      { kind: "slider", key: "low", label: "Canny low", min: 0, max: 255, step: 5, default: 100 },
      { kind: "slider", key: "high", label: "Canny high", min: 0, max: 400, step: 5, default: 200 },
      { kind: "toggle", key: "semantic", label: "Semantic (DeepLabV3)", default: false },
    ],
  },
};

export function moduleForLab(slug: string): LabModuleDef {
  return LAB_MODULES[slug] ?? PREVIEW_MODULE;
}
