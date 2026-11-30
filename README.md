# Machine Sight

**The seven CSST 106 Perception and Computer Vision laboratory activities, compiled into one interactive web application.**

[**Live site**](https://csst106-machine-sight.vercel.app) · [Lab index](https://csst106-machine-sight.vercel.app/labs) · [Printable report](https://csst106-machine-sight.vercel.app/report) · [Python programs](python/README.md) · [Lab 6 dataset](python/datasets/jeepney/README.md)

![Machine Sight home page: a wireframe machine vision camera under the title](docs/images/home.jpg)

Every laboratory activity has its own page following the official lab sheet: objectives, deliverables, theory, procedure, results, the sheet's questions and a conclusion. Each page also has a live **workbench** that runs the technique on sample photos, your own uploads, a video file or the webcam. All processing happens in your browser, in a Web Worker with WebGPU or WebAssembly. Nothing is uploaded to a server.

The home page is a scroll-driven 3D story that follows light through a machine vision camera, from the lens to the sensor to pixels. Each chapter introduces one lab, and its 3D scene is computed from a real photograph of a Quezon City street. The edge chapter lights pixels by Sobel magnitude, the histogram chapter stacks every pixel into its intensity bin, the PCA chapter draws the true principal axes of the image's colors, and the segmentation chapter separates its k-means clusters.

## Highlights

- **Seven complete labs** written up from real runs, with figures captured from the workbench and every lab sheet question answered.
- **Algorithms written from scratch** in TypeScript (Canny, CLAHE, SURF, SIFT, PCA with Lanczos, an RBF SVM) and checked against OpenCV, scikit-learn, Ultralytics and torchvision.
- **A custom object detector.** For Lab 6, YOLOv11n was trained on a new 244-photo jeepney dataset, and the trained model runs in the browser.
- **A printable A4 report** generated from the same content as the site, so the PDF always matches the pages.
- **Python versions** of every lab, as the lab sheets ask, with their saved outputs.

## Laboratory activities

| No. | Activity | What the workbench runs | Checked against |
| --- | --- | --- | --- |
| 01 | [Images](https://csst106-machine-sight.vercel.app/labs/images) | Shape and memory, BGR channels, grayscale, pixel read and write, crop, resize, rotate | Pixel values from OpenCV |
| 02 | [Edge Detection](https://csst106-machine-sight.vercel.app/labs/edge-detection) | Gaussian blur, Sobel x, y and magnitude, Canny with all five stages | OpenCV Canny statistics |
| 03 | [Histogram](https://csst106-machine-sight.vercel.app/labs/histogram) | Histograms with CDF, global equalization, CLAHE, contrast stretching, luminance equalization | OpenCV histogram statistics |
| 04 | [SURF Feature Detection](https://csst106-machine-sight.vercel.app/labs/surf-feature-detection) | SURF and U-SURF (Fast-Hessian, 64-D descriptor) and SIFT written from the papers; ORB; matching against a rotated, scaled copy checked against the known transform | OpenCV SIFT keypoint count |
| 05 | [PCA in Computer Vision](https://csst106-machine-sight.vercel.app/labs/pca) | LFW faces, PCA (Gram matrix and Lanczos), whitening, RBF SVM (SMO, one-vs-one, balanced weights), Eigenfaces, classification report | scikit-learn, 85.3% accuracy |
| 06 | [YOLOv11 Object Detection](https://csst106-machine-sight.vercel.app/labs/yolov11-object-detection) | YOLOv11n (COCO) letterbox, inference, decoding and NMS; the YOLOv11n jeepney model trained for this lab; load your own ONNX model | Ultralytics detections |
| 07 | [Segmentation](https://csst106-machine-sight.vercel.app/labs/segmentation) | Otsu, adaptive thresholding, region growing, marker-based watershed, Canny contours, DeepLabV3 semantic segmentation | torchvision DeepLabV3 output |

The **LABS** button in the top right corner of the site opens this index from any page. The figures in each lab's Results section are in `public/results/`.

![The Lab 6 workbench running the trained jeepney model on the Quezon City street photo](docs/images/workbench-lab06.jpg)

## Lab 6 spotlight: teaching YOLO what a jeepney is

The pre-trained YOLOv11n knows the 80 COCO classes, and a jeepney is not one of them, so it labels jeepneys as trucks or buses. Parts 2 to 4 of the lab fix that with a custom dataset and a trained model.

- **Dataset:** 244 photos from Wikimedia Commons' *Jeepneys* category with 358 jeepney boxes in YOLO format. There is one photo per upload series, so near-duplicates can't leak between splits. The split is 186 train, 46 validation and 12 test. Boxes were proposed by YOLOv11x and every photo was reviewed by hand. [How it was made](python/datasets/jeepney/README.md)
- **Training:** YOLOv11n from the COCO weights, 100 epochs at 640 px, 6.6 minutes on a Google Colab T4 ([notebook](python/lab06_train_colab.ipynb)).
- **Results:**

  | Split | Precision | Recall | mAP50 | mAP50-95 |
  | --- | --- | --- | --- | --- |
  | Validation (46 photos, 68 jeepneys) | 0.844 | 0.824 | 0.867 | 0.728 |
  | Test (12 photos, 19 jeepneys) | 1.000 | 0.987 | 1.000 | 0.829 |

![The same street photo through both models: the COCO model sees two trucks and a bus, the trained model finds the two jeepneys](public/results/lab06/street-coco-vs-jeepney.jpg)

The trained model was exported to ONNX and runs in the Lab 6 workbench as **YOLOv11n jeepney**. The full analysis, including where it still fails, is on the [Lab 6 page](https://csst106-machine-sight.vercel.app/labs/yolov11-object-detection).

## Running locally

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run start      # serve the production build
npm run lint
```

`npm run dev` and `npm run build` first copy ONNX Runtime's WebAssembly files into `public/ort/`.

## Printed report

`/report` renders all seven activities as one A4 document: a cover, the contents, and each activity's objectives, theory, procedure, results, answers and conclusion. It is built from the same MDX files as the lab pages. To save it as a PDF with page numbers in the contents, start the site and run:

```bash
python python/tools/print_report.py http://localhost:3000/report
```

The PDF is written to `report/CSST106-Laboratory-Report.pdf` (not tracked by git). It needs Chrome or Edge and PyMuPDF.

## Python programs

`python/` holds the OpenCV, scikit-learn and Ultralytics programs the lab sheets ask for, one per lab, with their saved outputs in `python/outputs/`. It also holds the Lab 6 jeepney dataset and the tools that collected it, labelled it and made its figures. See [python/README.md](python/README.md).

## Project structure

```
app/                     routes: home, /labs, /labs/[slug], /report, /about
content/labs/*.mdx       lab write-ups: theory, procedure, results, questions, conclusion
lib/labs/meta.ts         lab registry: order, titles, objectives, deliverables, status
lib/labs/modules/        workbench module definitions (parameters)
lib/labs/processors/     image processing functions, run in the worker
lib/workers/             the computer vision Web Worker and its loader table
lib/cv/                  image operations, drawing, SURF, SIFT, PCA, SVM, OpenCV.js and ONNX loaders
components/scene/        WebGL: the procedural camera, the Pixel Field, overlays
components/home/         home page chapters and scroll wiring
components/lab/          lab page template and the workbench
components/report/       the printable report layout
components/hud/          viewfinder HUD, LABS menu, preloader, scroll ruler
components/transition/   iris shutter page transition
public/models/           YOLOv11n, the YOLOv11n jeepney model and DeepLabV3 in ONNX format
public/data/lfw/         the LFW faces used by Lab 5
public/results/          figures captured from the workbench for the lab reports
python/                  Python lab programs, their outputs, the Lab 6 dataset and the tools
docs/images/             screenshots for this README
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

Use **Save figure for report** in the workbench to export the input and output side by side, with a caption listing every parameter value.

## Technology

- Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4
- three.js through React Three Fiber, GSAP ScrollTrigger and SplitText, Lenis
- A Comlink Web Worker for image processing
- OpenCV.js (`@techstark/opencv-js`) and ONNX Runtime Web (WebGPU or WebAssembly)
- MDX for lab content
- Python: OpenCV, scikit-learn, Ultralytics, PyTorch

## Credits

### Sample photographs

From Wikimedia Commons, resized to 1280 px wide.

| Photo | Author | License |
| --- | --- | --- |
| [Street, Quezon City](https://commons.wikimedia.org/wiki/File:01229jfWelcome_Rotonda_Quezon_City_Avenue_E._Rodriguez,_Sr._Espa%C3%B1a_Extension_Barangaysfvf_09.jpg) | Judgefloro | Public domain |
| [Crosswalk](https://commons.wikimedia.org/wiki/File:7612Kapampangan_pedestrians_crossing_roads_or_streets_45.jpg) | Judgefloro | CC0 1.0 |
| [Night traffic](https://commons.wikimedia.org/wiki/File:Cars_are_driving_down_the_street_at_night_2025.jpg) | Pattaya Patrol | CC BY-SA 4.0 |
| [Pedestrians](https://commons.wikimedia.org/wiki/File:A_photo_in_2018_of_rear_facades_of_modern_architecture_in_Amsterdam_city,_free_download;_location_is_behind_Oosterdokseiland._Fons_Heijnsbroek,_street_photography_of_The_Netherlands_in_high_resolution;_free_image_CC0.tif) | Fons Heijnsbroek | CC0 1.0 |
| [Window grid](https://commons.wikimedia.org/wiki/File:Windows_of_the_Frost_Building_(Toronto,_Canada).jpg) | Maksim Sokolov (maxergon.com) | CC BY-SA 4.0 |
| [Coins](https://commons.wikimedia.org/wiki/File:Coins_left_on_table.jpg) | miguesmart | Public domain |

The boxes drawn in the home page detection chapter are hand-annotated ground truth for the street photo, not model output.

The Lab 6 figures show photos from the jeepney dataset. Their authors and licenses are listed in the figure captions and in [`python/datasets/jeepney/sources.csv`](python/datasets/jeepney/sources.csv).

### Models and data

| Item | Source | License |
| --- | --- | --- |
| YOLOv11n | [Ultralytics](https://github.com/ultralytics/ultralytics), exported to ONNX | AGPL-3.0 |
| YOLOv11n jeepney | Trained in this project from YOLOv11n on the Lab 6 jeepney dataset, exported to ONNX | AGPL-3.0 |
| Jeepney dataset | 244 photos from Wikimedia Commons, labelled in this project ([python/datasets/jeepney](python/datasets/jeepney/README.md)) | Photos: CC0, public domain, CC BY and CC BY-SA, per `sources.csv` |
| DeepLabV3 MobileNetV3-Large | [torchvision](https://pytorch.org/vision/stable/models/deeplabv3.html), COCO with VOC labels, exported to ONNX | BSD-3-Clause |
| Labeled Faces in the Wild | [University of Massachusetts](http://vis-www.cs.umass.edu/lfw/) via `sklearn.datasets.fetch_lfw_people` | For research and education |

The source code is public because YOLOv11 is licensed under AGPL-3.0.

## Author

Francis Mistica, BSCS-4A. CSST 106 Perception and Computer Vision, Laguna State Polytechnic University, 1st Semester, AY 2026-2027.
