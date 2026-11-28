import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "About",
  description: "How this computer vision laboratory web application is built.",
};

const STACK: [string, string][] = [
  ["Framework", "Next.js 16 (App Router), React 19, TypeScript"],
  ["3D and motion", "three.js through React Three Fiber, GSAP ScrollTrigger, Lenis smooth scrolling"],
  ["Computer vision", "Hand-written TypeScript kernels in a Web Worker. OpenCV.js, ONNX Runtime Web and ml-matrix are added per lab as needed."],
  ["Styling", "Tailwind CSS 4, JetBrains Mono and Geist"],
  ["Hosting", "Static pages on Vercel. All image processing runs in the visitor's browser; nothing is uploaded."],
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
                The home page follows light through a machine vision camera, from lens to sensor to pixels, and each chapter of that journey introduces one lab. The 3D scenes are computed from a real image: the edge chapter lights pixels by Sobel magnitude, the histogram chapter stacks every pixel into its intensity bin, and the PCA chapter draws the true principal axes of the image colors.
              </p>
              <p>
                Each lab page carries its objectives, theory, procedure, results and conclusion, together with a workbench where the technique runs live on sample images, your own uploads, a video file or the webcam. The workbench exports figures with their settings for the printed laboratory report.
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
      </section>
      <SiteFooter />
    </>
  );
}
