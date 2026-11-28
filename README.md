# Machine Sight

**CSST 106 Computer Vision laboratory activities, compiled into one web application.**

Every laboratory activity has its own page with objectives, theory, procedure, results and conclusion, plus a live **workbench** that runs the technique on sample images, your own uploads, a video file or the webcam. All processing happens in the browser: nothing is uploaded to a server.

The home page is a scroll-driven 3D story that follows light through a machine vision camera, from lens to sensor to pixels. Each chapter of that story introduces one lab, and its 3D scene is computed from a real image: the edge chapter lights pixels by Sobel magnitude, the histogram chapter stacks every pixel into its intensity bin, the PCA chapter draws the true principal axes of the image colors, and the segmentation chapter separates its k-means clusters.

## Laboratory activities

| No. | Activity | Page |
| --- | --- | --- |
| 01 | Images | `/labs/images` |
| 02 | Edge Detection | `/labs/edge-detection` |
| 03 | Histogram | `/labs/histogram` |
| 04 | SURF Feature Detection | `/labs/surf-feature-detection` |
| 05 | PCA in Computer Vision | `/labs/pca` |
| 06 | YOLOv8 Object Detection | `/labs/yolov8-object-detection` |
| 07 | Segmentation | `/labs/segmentation` |

The **LABS** button in the top right corner opens the full index from any page.

## Running locally

Requires Node.js 20.9 or newer.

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
lib/cv/                  procedural sample images
components/scene/        WebGL: the procedural camera, the Pixel Field, overlays
components/home/         home page chapters and scroll wiring
components/lab/          lab page template and the workbench
components/hud/          viewfinder HUD, LABS menu, preloader, scroll ruler
components/transition/   iris shutter page transition
```

## Adding a lab's processing module

Each lab page already has a working workbench (inputs, worker, viewer, readout, export) running a shared preview module. To implement a lab:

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
- MDX for lab content

## Author

Francis Mistica, CSST 106 Computer Vision, Laguna State Polytechnic University.
