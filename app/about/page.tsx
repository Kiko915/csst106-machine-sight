import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { site } from "@/lib/site";
import { PHOTOS } from "@/lib/cv/photos";

export const metadata: Metadata = {
  title: "About",
  description: "How this computer vision laboratory web application is built.",
};

const STACK: [string, string][] = [
  ["Framework", "Next.js 16 (App Router), React 19, TypeScript"],
  ["3D and motion", "three.js through React Three Fiber, GSAP ScrollTrigger, Lenis smooth scrolling"],
  ["Computer vision", "TypeScript implementations of Sobel, Canny, CLAHE, SURF, SIFT, PCA and an SVM in a Web Worker, OpenCV.js for ORB, watershed and contours, and ONNX Runtime Web (WebGPU) for YOLOv11n and DeepLabV3. Each loads only on the lab that needs it."],
  ["Python", "OpenCV and scikit-learn versions of every lab in the repository's python folder, used to check the workbench results."],
  ["Styling", "Tailwind CSS 4, JetBrains Mono and Geist"],
  ["Hosting", "Static pages on Vercel. All image processing runs in the visitor's browser; nothing is uploaded."],
];

const MODELS: [string, string, string][] = [
  ["YOLOv11n", "Ultralytics, COCO classes, AGPL-3.0", "https://github.com/ultralytics/ultralytics"],
  ["DeepLabV3 MobileNetV3-Large", "torchvision, PASCAL VOC classes, BSD-3-Clause", "https://pytorch.org/vision/stable/models/deeplabv3.html"],
  ["Labeled Faces in the Wild", "University of Massachusetts, Amherst, through scikit-learn", "http://vis-www.cs.umass.edu/lfw/"],
];

export default function About() {
  return (
    <>
      <section className="frame-x min-h-[100dvh] pb-32 pt-[calc(var(--frame)+120px)]">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-16 md:grid-cols-12">
          <div className="md:col-span-7">
            <p className="t-label">About</p>
            <h1 className="t-display mt-4 !text-[calc(var(--s)*72)] md:!text-[calc(var(--s)*112)]">The instrument</h1>
            <div className="t-body mt-10 flex max-w-[60ch] flex-col gap-5">
              <p>
                {site.name} compiles the {site.course} {site.courseTitle} laboratory activities into a single web application, so every activity can be opened, run and checked in one place.
              </p>
              <p>
                The home page follows light through a machine vision camera, from lens to sensor to pixels, and each chapter of that journey introduces one lab. The 3D scenes are computed from a real photograph of a Quezon City street: the edge chapter lights pixels by Sobel magnitude, the histogram chapter stacks every pixel into its intensity bin, and the PCA chapter draws the true principal axes of the photo&apos;s colors. The boxes in the detection chapter are hand-annotated; Lab 6 runs the real detector.
              </p>
              <p>
                Each lab page carries its objectives, theory, procedure, results and conclusion, together with a workbench where the technique runs live on sample images, your own uploads, a video file or the webcam. The workbench exports figures with their settings, and the{" "}
                <a href="/report" className="underline decoration-mute underline-offset-2 hover:text-accent">
                  printable laboratory report
                </a>{" "}
                collects all seven activities as one A4 document.
              </p>
            </div>
          </div>
          <dl className="flex flex-col gap-6 md:col-span-4 md:col-start-9 md:pt-24">
            {STACK.map(([k, v]) => (
              <div key={k} className="border-t border-mute pt-3">
                <dt className="t-meta">{k}</dt>
                <dd className="t-body mt-1">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="mx-auto mt-24 max-w-[1200px]">
          <h2 className="t-label">Image credits</h2>
          <p className="t-body mt-3 max-w-[60ch] !text-mute-2">
            Sample photographs come from Wikimedia Commons and are resized to 1280 pixels wide. Thank you to their authors.
          </p>
          <ul className="mt-6 grid grid-cols-1 gap-x-10 gap-y-4 md:grid-cols-2">
            {PHOTOS.map((p) => (
              <li key={p.id} className="border-t border-mute/60 pt-3">
                <p className="t-body !text-ink-strong">{p.label}</p>
                <p className="t-meta mt-1">
                  {p.credit.author},{" "}
                  {p.credit.licenseUrl ? (
                    <a href={p.credit.licenseUrl} target="_blank" rel="noreferrer" className="underline decoration-mute underline-offset-2 hover:text-accent">
                      {p.credit.license}
                    </a>
                  ) : (
                    p.credit.license
                  )}
                  ,{" "}
                  <a href={p.credit.source} target="_blank" rel="noreferrer" className="underline decoration-mute underline-offset-2 hover:text-accent">
                    source
                  </a>
                </p>
              </li>
            ))}
          </ul>
        </div>

        <div className="mx-auto mt-20 max-w-[1200px]">
          <h2 className="t-label">Models and data</h2>
          <ul className="mt-6 grid grid-cols-1 gap-x-10 gap-y-4 md:grid-cols-2">
            {MODELS.map(([name, detail, href]) => (
              <li key={name} className="border-t border-mute/60 pt-3">
                <p className="t-body !text-ink-strong">{name}</p>
                <p className="t-meta mt-1">
                  {detail},{" "}
                  <a href={href} target="_blank" rel="noreferrer" className="underline decoration-mute underline-offset-2 hover:text-accent">
                    source
                  </a>
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <SiteFooter />
    </>
  );
}
