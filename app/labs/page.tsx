import type { Metadata } from "next";
import { LabTable } from "@/components/lab/LabTable";
import { SiteFooter } from "@/components/SiteFooter";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Laboratory activities",
  description: `All ${site.course} computer vision laboratory activities in one place.`,
};

export default function LabsIndex() {
  return (
    <>
      <section className="frame-x min-h-[100dvh] pb-32 pt-[calc(var(--frame)+120px)]">
        <div className="mx-auto max-w-[1200px]">
          <p className="t-label">
            {site.course} {site.courseTitle}
          </p>
          <h1 className="t-display mt-4 !text-[calc(var(--s)*72)] md:!text-[calc(var(--s)*120)]">Laboratory activities</h1>
          <p className="t-body mt-8 max-w-[52ch]">
            Each activity has its own page with objectives, theory, a live workbench that accepts images, video or the webcam, the procedure followed, and the results.
          </p>
          <div className="mt-16">
            <LabTable />
          </div>
        </div>
      </section>
      <SiteFooter />
    </>
  );
}
