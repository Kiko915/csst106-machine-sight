import type { Metadata } from "next";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { LABS, pad2, type LabMeta } from "@/lib/labs/meta";
import { site } from "@/lib/site";
import pages from "@/content/report-pages.json";
import {
  ReportAnswer,
  ReportCallout,
  ReportFigure,
  ReportFigureGrid,
  ReportFill,
  ReportH2,
  ReportQuestionsNote,
} from "@/components/report/ReportParts";
import Images from "@/content/labs/images.mdx";
import EdgeDetection from "@/content/labs/edge-detection.mdx";
import Histogram from "@/content/labs/histogram.mdx";
import Surf from "@/content/labs/surf-feature-detection.mdx";
import Pca from "@/content/labs/pca.mdx";
import Yolo from "@/content/labs/yolov11-object-detection.mdx";
import Segmentation from "@/content/labs/segmentation.mdx";

export const metadata: Metadata = {
  title: "Laboratory Report",
  description: `Printable laboratory report for ${site.course} ${site.courseTitle}.`,
  robots: { index: false },
};

const CONTENT: Record<string, typeof Images> = {
  images: Images,
  "edge-detection": EdgeDetection,
  histogram: Histogram,
  "surf-feature-detection": Surf,
  pca: Pca,
  "yolov11-object-detection": Yolo,
  segmentation: Segmentation,
};

/** Labs whose sheet asks for the program itself, printed as an appendix to the lab. */
const LISTINGS: Record<string, string> = {
  "edge-detection": "lab02_edge_detection.py",
  histogram: "lab03_histogram.py",
  pca: "lab05_eigenfaces.py",
};

/** Page numbers for the contents, written by python/tools/print_report.py. */
const PAGES = pages as Record<string, number | null>;

async function programSource(file: string) {
  "use cache";
  return readFile(path.join(process.cwd(), "python", file), "utf8");
}

const host = site.url.replace(/^https?:\/\//, "");
const repo = site.repo.replace(/^https?:\/\//, "");

export default async function Report() {
  const listings: Record<string, { file: string; code: string }> = {};
  for (const [slug, file] of Object.entries(LISTINGS)) listings[slug] = { file, code: await programSource(file) };

  return (
    <article className="report">
      {/* Running footer and page numbers (CSS page margin boxes) */}
      <style>{`@page { @bottom-left { content: "${site.course} Laboratory Report \\2014  ${site.student}, ${site.section}"; font: 8pt system-ui, sans-serif; color: #777; } @bottom-right { content: counter(page); font: 8pt system-ui, sans-serif; color: #777; } } @page :first { @bottom-left { content: none; } @bottom-right { content: none; } }`}</style>

      <Cover />
      <Contents />
      {LABS.map((lab) => (
        <LabSection key={lab.slug} lab={lab} listing={listings[lab.slug]} />
      ))}
    </article>
  );
}

function Cover() {
  return (
    <section className="r-cover">
      <div>
        <p className="r-cover-school">{site.school}</p>
        <p className="r-cover-sub">{site.program}</p>
      </div>
      <div>
        <p className="r-kicker">
          {site.course} &middot; {site.courseTitle}
        </p>
        <h1 className="r-cover-title">Laboratory Report</h1>
        <p className="r-cover-sub">Laboratory Activities 1 to {LABS.length}</p>
        <ol className="r-cover-labs">
          {LABS.map((lab) => (
            <li key={lab.slug}>
              {pad2(lab.number)} {lab.title}
            </li>
          ))}
        </ol>
      </div>
      <dl className="r-cover-meta">
        <div>
          <dt>Submitted by</dt>
          <dd>
            {site.student}
            <br />
            {site.section}
          </dd>
        </div>
        <div>
          <dt>Submitted to</dt>
          <dd>{site.instructor}</dd>
        </div>
        <div>
          <dt>Term</dt>
          <dd>{site.term}</dd>
        </div>
        <div>
          <dt>Date submitted</dt>
          <dd className="r-blank" />
        </div>
      </dl>
      <p className="r-cover-foot">
        Web application: {host} &middot; Source code: {repo}
      </p>
    </section>
  );
}

function Contents() {
  return (
    <section className="r-break">
      <h2 className="r-h2 r-h2-plain">Contents</h2>
      <ol className="r-toc">
        {LABS.map((lab) => (
          <li key={lab.slug}>
            <span className="r-toc-no">{pad2(lab.number)}</span>
            <span className="r-toc-title">
              {lab.title}
              <span className="r-toc-topic">{lab.topic}</span>
            </span>
            <span className="r-toc-dots" />
            <span className="r-toc-page">{PAGES[lab.slug] ?? ""}</span>
          </li>
        ))}
      </ol>
      <div className="r-about">
        <p>
          This report is generated from the same source as the web application at <strong>{host}</strong>, where every activity can be run live. Each
          activity follows the lab sheet: objectives, theory, procedure, results and discussion, the sheet&apos;s questions and a conclusion.
        </p>
        <p>
          All figures were captured from the activity&apos;s workbench, which runs the technique in the browser, and the results were checked against
          OpenCV, scikit-learn, Ultralytics and torchvision in Python. The Python programs are in the <code>python</code> folder of the repository at{" "}
          <strong>{repo}</strong>.
        </p>
      </div>
    </section>
  );
}

function LabSection({ lab, listing }: { lab: LabMeta; listing?: { file: string; code: string } }) {
  const Content = CONTENT[lab.slug];
  return (
    <section className="r-break r-lab">
      <header>
        <p className="r-kicker">Laboratory Activity {pad2(lab.number)}</p>
        <h1 className="r-title">{lab.title}</h1>
        <dl className="r-lab-meta">
          <div>
            <dt>Topic</dt>
            <dd>{lab.topic}</dd>
          </div>
          <div>
            <dt>Week</dt>
            <dd>{lab.week}</dd>
          </div>
          <div>
            <dt>Tools</dt>
            <dd>{lab.tools.join(", ")}</dd>
          </div>
        </dl>
      </header>

      <h2 className="r-h2">Objectives</h2>
      <ol className="r-objectives">
        {lab.objectives.map((o, i) => (
          <li key={i}>{o}</li>
        ))}
      </ol>

      <div className="prose-lab r-prose">
        <Content
          components={{
            h2: ReportH2,
            Workbench: () => null,
            QuestionsNote: () => <ReportQuestionsNote lab={lab} />,
            Answer: ({ n, children }: { n: number; children: React.ReactNode }) => (
              <ReportAnswer lab={lab} n={n}>
                {children}
              </ReportAnswer>
            ),
            Fill: ReportFill,
            Figure: ReportFigure,
            FigureGrid: ReportFigureGrid,
            Callout: ReportCallout,
          }}
        />
      </div>

      {listing ? (
        <div className="r-listing">
          <h2 className="r-h2">Appendix: program listing</h2>
          <p className="r-listing-file">python/{listing.file}</p>
          <pre>
            <code>{listing.code}</code>
          </pre>
        </div>
      ) : null}
    </section>
  );
}
