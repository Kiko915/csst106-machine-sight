# Machine Sight

**CSST 106 Perception and Computer Vision laboratory activities, compiled into one web application.**

Every laboratory activity has its own page following the official lab sheet: objectives, deliverables, theory, procedure, results, the sheet's questions and a conclusion, plus a live **workbench** that runs the technique on sample images, your own uploads, a video file or the webcam. All processing happens in the browser: nothing is uploaded to a server.

The home page is a scroll-driven 3D story that follows light through a machine vision camera, from lens to sensor to pixels. Each chapter of that story introduces one lab, and its 3D scene is computed from a real photograph of a Quezon City street: the edge chapter lights pixels by Sobel magnitude, the histogram chapter stacks every pixel into its intensity bin, the PCA chapter draws the true principal axes of the image colors, and the segmentation chapter separates its k-means clusters.

## Laboratory activities

| No. | Activity | Page |
| --- | --- | --- |
| 01 | Images | `/labs/images` |
| 02 | Edge Detection | `/labs/edge-detection` |
| 03 | Histogram | `/labs/histogram` |
| 04 | SURF Feature Detection | `/labs/surf-feature-detection` |
| 05 | PCA in Computer Vision | `/labs/pca` |
| 06 | YOLOv11 Object Detection | `/labs/yolov11-object-detection` |
| 07 | Segmentation | `/labs/segmentation` |

The **LABS** button in the top right corner opens the full index from any page.

## What each workbench runs

| Lab | In the browser | Libraries |
| --- | --- | --- |
| 01 Images | Shape and memory, BGR channels, grayscale, pixel read and write, crop, resize, rotate | TypeScript |
| 02 Edge Detection | Gaussian blur, Sobel x / y / magnitude, Canny with all five stages | TypeScript |
| 03 Histogram | Histograms with CDF, global equalization, CLAHE, contrast stretching, luminance equalization | TypeScript |
| 04 SURF | SURF and U-SURF (Fast-Hessian, 64-D descriptor) and SIFT written from the papers; ORB; matching against a rotated, scaled copy checked against the known transform | TypeScript, OpenCV.js |
| 05 PCA | LFW faces, PCA (Gram matrix and Lanczos), whitening, RBF SVM (SMO, one-vs-one, balanced weights), Eigenfaces, classification report | TypeScript |
| 06 YOLOv11 | YOLOv11n (COCO) letterbox, inference, decoding and NMS; the YOLOv11n jeepney model trained on the custom dataset; load your own trained ONNX model | ONNX Runtime Web (WebGPU or WebAssembly) |
| 07 Segmentation | Otsu, adaptive thresholding, region growing, marker-based watershed, Canny contours, DeepLabV3 semantic segmentation | TypeScript, OpenCV.js, ONNX Runtime Web |

Each result was checked against a Python reference: the same pixel values in Lab 1, the same Canny and histogram statistics in Labs 2 and 3, OpenCV's SIFT keypoint count in Lab 4, scikit-learn's 85.3% accuracy in Lab 5, Ultralytics' detections in Lab 6 and torchvision's DeepLabV3 output in Lab 7. The figures in each lab's Results section were captured from the workbench and are in `public/results/`.

## Python programs

`python/` holds the OpenCV and scikit-learn programs the lab sheets ask for, one per lab, with their saved outputs. See [python/README.md](python/README.md).

## Printed report

`/report` renders all seven activities as one A4 document (cover, contents, and each activity's objectives, theory, procedure, results, answers and conclusion) from the same MDX files as the lab pages, so the printed copy always matches the site. To save it as a PDF with page numbers in the contents, start the site and run:

```bash
python python/tools/print_report.py http://localhost:3000/report
```

The PDF is written to `report/CSST106-Laboratory-Report.pdf` (ignored by git).

## Running locally

Requires Node.js 20.9 or newer. `npm run dev` and `npm run build` first copy ONNX Runtime's WebAssembly files into `public/ort/`.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run start      # serve the production build
npm run lint
```

## Project structure

```
app/                     routes: home, /labs, /labs/[slug], /about
content/labs/*.mdx       lab write-ups: theory, procedure, results, conclusion
lib/labs/meta.ts         lab registry: order, titles, objectives, status
lib/labs/modules/        workbench module definitions (parameters)
lib/labs/processors/     image processing functions, run in the worker
lib/workers/             the computer vision Web Worker and its loader table
lib/cv/                  image operations, drawing, SURF, SIFT, PCA, SVM, OpenCV.js and ONNX loaders
public/models/           YOLOv11n, the YOLOv11n jeepney model and DeepLabV3 in ONNX format
public/data/lfw/         the LFW faces used by Lab 5
public/results/          figures captured from the workbench for the lab reports
python/                  Python lab programs, their outputs, the Lab 6 jeepney dataset and the tools
components/scene/        WebGL: the procedural camera, the Pixel Field, overlays
components/home/         home page chapters and scroll wiring
components/lab/          lab page template and the workbench
components/hud/          viewfinder HUD, LABS menu, preloader, scroll ruler
components/transition/   iris shutter page transition
```

## How a lab module works

Each lab's workbench runs a processor in a Web Worker. To change one or add a new lab:

1. Write a processor in `lib/labs/processors/<name>.ts`. It receives an `ImageData` and the parameter values, and returns one or more labelled output images plus optional metrics:

   ```ts
   const processor: LabProcessor = (input, params) => ({
     outputs: [{ label: "Sobel magnitude", image: result }],
     metrics: { "Edge pixels": count },
   });
   ```

2. Register it in `lib/workers/processors.ts`.
3. Describe its parameters in `lib/labs/modules/index.ts` and map the lab slug to it.
4. Fill in the lab's results and conclusion in `content/labs/<slug>.mdx` and set its `status` in `lib/labs/meta.ts`.

Use **Save figure for report** in the workbench to export input and output side by side with a caption listing every parameter value.

## Technology

- Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4
- three.js through React Three Fiber, GSAP ScrollTrigger and SplitText, Lenis
- Comlink Web Worker for image processing
- OpenCV.js (`@techstark/opencv-js`) and ONNX Runtime Web
- MDX for lab content

## Image credits

Sample photographs are from Wikimedia Commons, resized to 1280 px wide.

| Photo | Author | License |
| --- | --- | --- |
| [Street, Quezon City](https://commons.wikimedia.org/wiki/File:01229jfWelcome_Rotonda_Quezon_City_Avenue_E._Rodriguez,_Sr._Espa%C3%B1a_Extension_Barangaysfvf_09.jpg) | Judgefloro | Public domain |
| [Crosswalk](https://commons.wikimedia.org/wiki/File:7612Kapampangan_pedestrians_crossing_roads_or_streets_45.jpg) | Judgefloro | CC0 1.0 |
| [Night traffic](https://commons.wikimedia.org/wiki/File:Cars_are_driving_down_the_street_at_night_2025.jpg) | Pattaya Patrol | CC BY-SA 4.0 |
| [Pedestrians](https://commons.wikimedia.org/wiki/File:A_photo_in_2018_of_rear_facades_of_modern_architecture_in_Amsterdam_city,_free_download;_location_is_behind_Oosterdokseiland._Fons_Heijnsbroek,_street_photography_of_The_Netherlands_in_high_resolution;_free_image_CC0.tif) | Fons Heijnsbroek | CC0 1.0 |
| [Window grid](https://commons.wikimedia.org/wiki/File:Windows_of_the_Frost_Building_(Toronto,_Canada).jpg) | Maksim Sokolov (maxergon.com) | CC BY-SA 4.0 |
| [Coins](https://commons.wikimedia.org/wiki/File:Coins_left_on_table.jpg) | miguesmart | Public domain |

The boxes drawn in the home page detection chapter are hand-annotated ground truth for the street photo, not model output.

The Lab 6 figures of the custom dataset show photos from the jeepney dataset; their authors and licenses are listed in the figure captions and in `python/datasets/jeepney/sources.csv`.

## Models and data

| Item | Source | License |
| --- | --- | --- |
| YOLOv11n | [Ultralytics](https://github.com/ultralytics/ultralytics), exported to ONNX | AGPL-3.0 |
| YOLOv11n jeepney | Trained in this project from YOLOv11n on the Lab 6 jeepney dataset, exported to ONNX | AGPL-3.0 |
| Jeepney dataset | 244 photos from Wikimedia Commons, labelled in this project ([python/datasets/jeepney](python/datasets/jeepney/README.md)); each photo's author and license are in its `sources.csv` | CC0, public domain, CC BY and CC BY-SA |
| DeepLabV3 MobileNetV3-Large | [torchvision](https://pytorch.org/vision/stable/models/deeplabv3.html), COCO with VOC labels, exported to ONNX | BSD-3-Clause |
| Labeled Faces in the Wild | [University of Massachusetts](http://vis-www.cs.umass.edu/lfw/) via `sklearn.datasets.fetch_lfw_people` | For research and education |

Because YOLOv11 is AGPL-3.0, this project's source code is public.

## Author

Francis Mistica, CSST 106 Perception and Computer Vision, Laguna State Polytechnic University.
