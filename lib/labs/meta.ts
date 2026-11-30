/**
 * The lab registry: one entry per laboratory activity.
 *
 * This file is the single source of truth for lab order, titles, objectives,
 * deliverables, questions and status. Content follows the official CSST106
 * laboratory sheets. The home chapters, the LABS menu, the index table, the
 * lab pages and (later) the printed report all read from here. Prose lives
 * in content/labs/<slug>.mdx.
 *
 * To add Lab 8: append an entry here and add content/labs/<slug>.mdx.
 */

export type LabStatus = "planned" | "in-progress" | "complete";

export type LabInput = "image" | "imagePair" | "video" | "webcam";

export type LabMeta = {
  number: number;
  slug: string;
  title: string;
  /** Topic as written on the lab sheet */
  topic: string;
  /** Week numbers from the lab sheet */
  week: string;
  /** One sentence used on the home chapter and the menu. */
  summary: string;
  objectives: string[];
  techniques: string[];
  tools: string[];
  inputs: LabInput[];
  /** What the lab sheet asks to be submitted */
  deliverables: string[];
  /** Questions from the lab sheet, answered in the report */
  questions: string[];
  /** Where the questions are answered, if the sheet specifies */
  questionsNote?: string;
  /** The sheet requires handwritten answers, so the printed report leaves them out */
  handwrittenAnswers?: boolean;
  status: LabStatus;
};

export const LABS: LabMeta[] = [
  {
    number: 1,
    slug: "images",
    title: "Images",
    topic: "Image Manipulation",
    week: "1-2",
    summary:
      "How a picture is stored: a grid of pixel values with a height, a width and color channels you can read, change and transform.",
    objectives: [
      "Understand how digital images are represented: a 2D or 3D array of pixel values with height, width and channels.",
      "Load a color image, display it, read its shape and explain OpenCV's BGR channel order.",
      "Convert a color image to grayscale and compare the two.",
      "Examine pixel values at specific coordinates and change a pixel's color.",
      "Perform basic manipulations: crop a region of interest, resize, and rotate by 90 degrees.",
    ],
    techniques: ["Image representation", "BGR channels", "Grayscale conversion", "Pixel access", "Crop, resize, rotate"],
    tools: ["TypeScript", "Canvas 2D", "OpenCV.js"],
    inputs: ["image", "webcam"],
    deliverables: [
      "A short report describing the steps performed and what was learned about image representation and manipulation.",
      "Screenshots of the original, grayscale and manipulated images.",
    ],
    questions: [
      "How are images digitally represented and manipulated?",
      "What is the significance of color channels and pixel values?",
      "What are real-life applications of computer vision that involve image processing?",
    ],
    status: "complete",
  },
  {
    number: 2,
    slug: "edge-detection",
    title: "Edge Detection",
    topic: "Edge Detection Technique",
    week: "3-4",
    summary:
      "Finding where intensity changes sharply, comparing the Sobel gradient with the multi-stage Canny detector.",
    objectives: [
      "Preprocess an image for edge detection: grayscale conversion and Gaussian blur.",
      "Apply the Sobel operator in x and y and combine the results into a gradient magnitude map.",
      "Apply the Canny edge detector and understand its thresholds.",
      "Display the original image, the Sobel edges and the Canny edges side by side.",
      "Compare the edge maps and explain how the two methods differ.",
    ],
    techniques: ["Gaussian blur", "Sobel x and y", "Gradient magnitude", "Canny", "Hysteresis thresholds"],
    tools: ["TypeScript", "Hand-written convolution kernels"],
    inputs: ["image", "webcam", "video"],
    deliverables: [
      "A program that performs Sobel and Canny edge detection on an input image.",
      "The original image, Sobel edges and Canny edges displayed side by side.",
      "An explanation of the differences between the edge maps, and a conclusion.",
    ],
    questions: [
      "Explain the differences between the edge maps produced by the Sobel and Canny methods, using the original, Sobel and Canny results side by side.",
    ],
    status: "complete",
  },
  {
    number: 3,
    slug: "histogram",
    title: "Histogram",
    topic: "Histogram Equalization and Contrast Adjustment in Computer Vision",
    week: "4-5",
    summary:
      "Counting how often each intensity occurs, then reshaping that distribution with equalization and contrast adjustment.",
    objectives: [
      "Understand and implement histogram equalization to enhance image contrast.",
      "Perform global and adaptive histogram equalization (CLAHE) to improve image quality.",
      "Equalize color images through the luminance channel in YUV or HSV.",
      "Apply contrast adjustment techniques and analyze their impact on image visualization.",
    ],
    techniques: ["Histogram", "Global equalization", "Luminance equalization", "Contrast stretching", "CLAHE"],
    tools: ["TypeScript", "Canvas 2D"],
    inputs: ["image", "webcam"],
    deliverables: [
      "Python code for histogram equalization (Part 3 of the sheet).",
      "Original, globally equalized and CLAHE images with their histograms.",
      "Observations comparing detail visibility, contrast and noise, answers to the questions, and a conclusion.",
    ],
    questions: [
      "What is histogram equalization?",
      "Why do we need histogram equalization?",
      "How does histogram equalization work?",
      "How does CLAHE work?",
      "What is a possible real-world application of histogram equalization?",
    ],
    status: "complete",
  },
  {
    number: 4,
    slug: "surf-feature-detection",
    title: "SURF Feature Detection",
    topic: "SURF Feature Detection in Python using OpenCV",
    week: "6",
    summary:
      "Detecting scale and rotation invariant keypoints with box filters on an integral image, then matching them across views.",
    objectives: [
      "Understand the theory behind SURF: integral images, the Hessian detector and Haar wavelet descriptors.",
      "Detect SURF keypoints and descriptors and visualize them with their size and orientation.",
      "Observe how the Hessian threshold changes the number of keypoints.",
      "Match features between two images using SURF descriptors.",
      "Compare SURF with ORB and SIFT on the same images, and explore upright SURF (U-SURF).",
    ],
    techniques: ["Integral image", "Hessian threshold", "SURF descriptor", "Feature matching", "ORB and SIFT", "U-SURF"],
    tools: ["TypeScript", "OpenCV.js"],
    inputs: ["imagePair", "image"],
    deliverables: [
      "Feature matching between two images using SURF descriptors.",
      "A comparison of SURF, ORB and SIFT on the same images.",
      "Results of upright SURF (U-SURF) where orientation invariance is not needed.",
    ],
    questions: [
      "What effect does changing the Hessian threshold have on the number of detected keypoints?",
      "What are the descriptors in SURF used for, and why are they important?",
      "How does SURF compare to SIFT and ORB in feature detection and speed?",
    ],
    questionsNote: "Answered handwritten on A4 paper.",
    handwrittenAnswers: true,
    status: "complete",
  },
  {
    number: 5,
    slug: "pca",
    title: "PCA in Computer Vision",
    topic: "Facial Recognition using Principal Component Analysis (Eigenfaces)",
    week: "7-8",
    summary:
      "Reducing face images to a few principal components, the Eigenfaces, and recognizing people from those weights alone.",
    objectives: [
      "Load, flatten and preprocess high-dimensional face images for mathematical modeling.",
      "Apply PCA to extract the most significant variance features (Eigenfaces) from a face dataset.",
      "Quantify the trade-off between the number of components and information retained (cumulative explained variance).",
      "Train a Support Vector Machine to recognize individuals from their reduced PCA projections.",
    ],
    techniques: ["Flattening", "PCA", "Eigenfaces", "Whitening", "SVM classifier", "Explained variance"],
    tools: ["TypeScript", "Lanczos PCA", "RBF SVM (SMO)", "LFW face dataset"],
    inputs: ["image"],
    deliverables: [
      "A commented notebook or script implementing the four tasks.",
      "A report answering the post-lab questions: variance plot, Eigenface interpretation, whitening, failure analysis.",
    ],
    questions: [
      "Plot the cumulative explained variance against the number of components. How many components retain 90% of the variance?",
      "What global facial features do the first three Eigenfaces capture, and how do they differ from the last three?",
      "What does whitening do to the projected data mathematically, and why does it help an SVM?",
      "For faces the SVM misclassified, what visual evidence (lighting, angle, accessories) explains why the Eigenface approach failed?",
      "Why is dimensionality reduction important in computer vision?",
      "What is the difference between the first and the second principal component?",
      "If PCA reduces an image from 1,000 features to 100 components, what information might be lost?",
      "How can PCA be applied to face recognition?",
      "Why should image features be centered before applying PCA?",
    ],
    status: "complete",
  },
  {
    number: 6,
    slug: "yolov11-object-detection",
    title: "YOLOv11 Object Detection",
    topic: "YOLOv11 Object Detection",
    week: "8-9",
    summary:
      "A single-pass neural network that predicts boxes, classes and confidences for every object in a frame, then trained on your own data.",
    objectives: [
      "Run real-time object detection with a pre-trained YOLOv11n model and observe accuracy and speed.",
      "Prepare and annotate a custom dataset in YOLO format.",
      "Train YOLOv11 on the custom dataset.",
      "Evaluate the trained model and interpret precision, recall and mAP.",
    ],
    techniques: ["One-stage detection", "Bounding boxes", "YOLO annotation format", "Training", "Precision, recall, mAP"],
    tools: ["ONNX Runtime Web", "YOLOv11n (Ultralytics)", "WebGPU / WASM", "Ultralytics training (Python)", "Wikimedia Commons jeepney dataset"],
    inputs: ["image", "video", "webcam"],
    deliverables: [
      "Real-time detection results from the pre-trained YOLOv11n model.",
      "A custom annotated dataset, the training run and its metrics.",
      "Evaluation of the trained model on new images or video, and the answer to the question.",
    ],
    questions: [
      "What is object detection in computer vision, and how does it differ from image classification? Explain using a real-world example.",
    ],
    status: "complete",
  },
  {
    number: 7,
    slug: "segmentation",
    title: "Segmentation",
    topic: "Segmentation Technique",
    week: "13",
    summary:
      "Partitioning an image into meaningful regions with thresholding, region growing and watershed, edges, and a semantic segmentation network.",
    objectives: [
      "Segment images with global (Otsu) and adaptive thresholding.",
      "Apply region-based segmentation: region growing from seed points and the watershed algorithm.",
      "Use edge detection and closed contours to guide segmentation.",
      "Perform semantic segmentation with a pre-trained deep learning model such as DeepLab or U-Net.",
      "Compare the methods qualitatively and, with ground truth, quantitatively using IoU.",
    ],
    techniques: ["Otsu threshold", "Adaptive threshold", "Region growing", "Watershed", "Edge-based contours", "Semantic segmentation"],
    tools: ["TypeScript", "OpenCV.js", "DeepLab (pre-trained)"],
    inputs: ["image", "webcam"],
    deliverables: [
      "Results of thresholding, region-based, edge-based and semantic segmentation.",
      "A comparison of the methods, their use cases and limitations, and a conclusion.",
    ],
    questions: [
      "Explain the differences between thresholding, region-based, edge-based and semantic segmentation. Give one advantage and one limitation of each method.",
    ],
    questionsNote: "Answered on A4 bond paper.",
    status: "complete",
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
