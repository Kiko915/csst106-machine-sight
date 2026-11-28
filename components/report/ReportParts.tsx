/* eslint-disable @next/next/no-img-element -- report figures are static result images printed as-is */
import { type LabMeta } from "@/lib/labs/meta";

/**
 * Print versions of the MDX components used in content/labs, for the
 * printable report at /report. The lab text itself is the same MDX the web
 * pages render, so the report and the site cannot drift apart.
 */

const slug = (children: React.ReactNode) =>
  String(Array.isArray(children) ? children.join("") : children)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

/** Section heading. The interactive Workbench section is hidden in print by CSS. */
export function ReportH2({ children }: { children?: React.ReactNode }) {
  return (
    <h2 className="r-h2" data-h={slug(children)}>
      {children}
    </h2>
  );
}

export function ReportFigure({ src, caption, narrow = false }: { src: string; caption: string; narrow?: boolean }) {
  return (
    <figure className={`r-fig${narrow ? " r-fig-narrow" : ""}`}>
      <img src={src} alt={caption} loading="eager" decoding="sync" />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

export function ReportFigureGrid({ cols = 2, children }: { cols?: 2 | 3; children: React.ReactNode }) {
  return <div className={`r-grid r-grid-${cols}`}>{children}</div>;
}

export function ReportQuestionsNote({ lab }: { lab: LabMeta }) {
  if (!lab.handwrittenAnswers) return null;
  return (
    <p className="r-note">
      As the lab sheet requires, the answers to these questions are handwritten on A4 paper and attached to this report.
    </p>
  );
}

export function ReportAnswer({ lab, n, children }: { lab: LabMeta; n: number; children: React.ReactNode }) {
  return (
    <div className="r-qa">
      <p className="r-q">
        <span className="r-q-n">Question {n}.</span> {lab.questions[n - 1]}
      </p>
      {lab.handwrittenAnswers ? null : <div className="prose-lab r-prose">{children}</div>}
    </div>
  );
}

export function ReportFill({ children }: { children: React.ReactNode }) {
  return <span className="r-fill">{children}</span>;
}

export function ReportCallout({ kind = "note", children }: { kind?: "note" | "todo"; children: React.ReactNode }) {
  return (
    <div className={`r-callout${kind === "todo" ? " r-callout-todo" : ""}`}>
      <p className="r-callout-label">{kind === "todo" ? "To be completed" : "Note"}</p>
      <div>{children}</div>
    </div>
  );
}
