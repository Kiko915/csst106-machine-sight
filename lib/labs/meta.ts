/**
 * The lab registry: one entry per laboratory activity.
 *
 * This file is the single source of truth for lab order, titles, objectives
 * and status. The home chapters, the LABS menu, the index table, the lab
 * pages and (later) the printed report all read from here. Prose lives in
 * content/labs/<slug>.mdx.
 *
 * To add Lab 8: append an entry here and add content/labs/<slug>.mdx.
 */

export type LabStatus = "planned" | "in-progress" | "complete";

export type LabInput = "image" | "imagePair" | "video" | "webcam";

export type LabMeta = {
  number: number;
  slug: string;
  title: string;
  /** One sentence used on the home chapter and the menu. */
  summary: string;
  objectives: string[];
  techniques: string[];
  tools: string[];
  inputs: LabInput[];
  status: LabStatus;
};

export const LABS: LabMeta[] = [
  {
    number: 1,
    slug: "images",
    title: "Images",
    summary:
      "How a picture is stored: a grid of numbers with a width, a height and channels you can read, convert and transform.",
    objectives: [
      "Load an image or a webcam frame and read its properties: dimensions, channels, bit depth and memory size.",
      "Inspect individual pixel values and relate them to the colors on screen.",
      "Convert between color spaces (RGB, grayscale, HSV, LAB, YCrCb) and split an image into its channels.",
      "Apply geometric transformations: resize, crop, rotate, flip and translate.",
      "Adjust intensity with brightness, contrast, negative and gamma operations.",
    ],
    techniques: ["Pixel access", "Color spaces", "Channel split", "Geometric transforms", "Intensity transforms"],
    tools: ["TypeScript", "Canvas 2D", "OpenCV.js"],
    inputs: ["image", "webcam"],
    status: "planned",
  },
  {
    number: 2,
    slug: "edge-detection",
    title: "Edge Detection",
    summary:
      "Finding where intensity changes sharply, from first-derivative gradient operators to the multi-stage Canny detector.",
    objectives: [
      "Explain image gradients and why edges correspond to large intensity derivatives.",
      "Apply Sobel, Prewitt and Roberts operators and compare their gradient magnitude maps.",
      "Apply the Laplacian and Laplacian of Gaussian as second-derivative detectors.",
      "Run the Canny detector and observe each stage: smoothing, gradient, non-maximum suppression and hysteresis.",
      "Tune thresholds and kernel size and describe their effect on the result.",
    ],
    techniques: ["Convolution", "Sobel", "Prewitt", "Roberts", "Laplacian / LoG", "Canny"],
    tools: ["TypeScript", "Hand-written convolution kernels"],
    inputs: ["image", "webcam", "video"],
    status: "planned",
  },
  {
    number: 3,
    slug: "histogram",
    title: "Histogram",
    summary:
      "Counting how often each intensity occurs, then reshaping that distribution to fix exposure and contrast.",
    objectives: [
      "Compute and plot grayscale and per-channel color histograms.",
      "Read image statistics (min, max, mean, standard deviation) from the histogram.",
      "Improve contrast with linear contrast stretching.",
      "Apply global histogram equalization using the cumulative distribution function.",
      "Apply CLAHE and compare local against global equalization.",
    ],
    techniques: ["Histogram", "CDF", "Contrast stretching", "Equalization", "CLAHE"],
    tools: ["TypeScript", "Canvas 2D"],
    inputs: ["image", "webcam"],
    status: "planned",
  },
  {
    number: 4,
    slug: "surf-feature-detection",
    title: "SURF Feature Detection",
    summary:
      "Detecting scale and rotation invariant keypoints with box filters on an integral image, then matching them across views.",
    objectives: [
      "Build an integral image and use it to evaluate box filters in constant time.",
      "Detect keypoints with the Fast-Hessian detector across octaves and scales.",
      "Assign orientations and compute 64-dimensional SURF descriptors.",
      "Match descriptors between two images using nearest neighbour search and the ratio test.",
      "Estimate a homography with RANSAC to locate an object in a scene, and compare SURF with ORB.",
    ],
    techniques: ["Integral image", "Fast-Hessian", "SURF descriptor", "Ratio test", "RANSAC homography"],
    tools: ["TypeScript", "OpenCV.js"],
    inputs: ["imagePair", "image"],
    status: "planned",
  },
  {
    number: 5,
    slug: "pca",
    title: "PCA in Computer Vision",
    summary:
      "Finding the directions of greatest variance in image data, and keeping only the few components that matter.",
    objectives: [
      "Explain covariance, eigenvectors and eigenvalues in the context of image data.",
      "Compress a grayscale image by projecting it onto its top k principal components.",
      "Plot explained variance and choose k from a scree plot.",
      "Measure reconstruction quality with MSE and PSNR against compression ratio.",
      "Visualize the RGB distribution of an image as a 3D point cloud with its principal axes.",
    ],
    techniques: ["Covariance", "Eigen decomposition", "Dimensionality reduction", "Reconstruction", "PSNR"],
    tools: ["TypeScript", "ml-matrix", "three.js"],
    inputs: ["image"],
    status: "planned",
  },
  {
    number: 6,
    slug: "yolov8-object-detection",
    title: "YOLOv8 Object Detection",
    summary:
      "A single-pass neural network that predicts boxes, classes and confidences for every object in a frame.",
    objectives: [
      "Describe the one-stage detection pipeline of YOLOv8: backbone, neck and anchor-free head.",
      "Run a pretrained YOLOv8n model in the browser on images, video and the webcam.",
      "Apply letterbox preprocessing and decode the raw output tensor into boxes.",
      "Filter detections with confidence thresholds and non-maximum suppression.",
      "Report detections per class and measure inference speed in frames per second.",
    ],
    techniques: ["CNN detector", "Letterboxing", "Confidence threshold", "IoU", "Non-maximum suppression"],
    tools: ["ONNX Runtime Web", "YOLOv8n (Ultralytics)", "WebGPU / WASM"],
    inputs: ["image", "video", "webcam"],
    status: "planned",
  },
  {
    number: 7,
    slug: "segmentation",
    title: "Segmentation",
    summary:
      "Partitioning an image into meaningful regions, from simple thresholds to clustering and marker-based watershed.",
    objectives: [
      "Segment images with global thresholding and Otsu's automatic threshold.",
      "Apply adaptive thresholding to images with uneven lighting.",
      "Group pixels by color with k-means clustering.",
      "Separate touching objects with the marker-based watershed algorithm.",
      "Extract contours and overlay segmentation masks on the original image.",
    ],
    techniques: ["Thresholding", "Otsu", "Adaptive threshold", "K-means", "Watershed", "Contours"],
    tools: ["TypeScript", "OpenCV.js"],
    inputs: ["image", "webcam"],
    status: "planned",
  },
];

export const pad2 = (n: number) => String(n).padStart(2, "0");

export function getLab(slug: string): LabMeta | undefined {
  return LABS.find((lab) => lab.slug === slug);
}

export function labHref(lab: LabMeta) {
  return `/labs/${lab.slug}`;
}

export const STATUS_LABEL: Record<LabStatus, string> = {
  planned: "Planned",
  "in-progress": "In progress",
  complete: "Complete",
};
