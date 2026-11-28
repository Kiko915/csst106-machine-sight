import { pad2, type LabMeta } from "@/lib/labs/meta";

/**
 * Lab sheet questions and their answers, used inside the MDX "Questions"
 * section. The question text comes from lib/labs/meta.ts so the web page
 * and the printed report always quote the sheet the same way; the answer is
 * written in the MDX.
 */

/** Where the sheet says the questions are answered (for example on A4). */
export function QuestionsNote({ lab }: { lab: LabMeta }) {
  return (
    <p className="t-meta">
      Questions from the lab sheet, with answers.
      {lab.questionsNote ? <span className="ml-1 text-ink">{lab.questionsNote}</span> : null}
    </p>
  );
}

export function Answer({ lab, n, children }: { lab: LabMeta; n: number; children: React.ReactNode }) {
  const question = lab.questions[n - 1] ?? "";
  return (
    <section className="not-prose mt-8 border-t border-mute/70 pt-5">
      <div className="grid grid-cols-12 gap-x-4">
        <span className="t-meta col-span-12 mb-2 md:col-span-1 md:mb-0 md:pt-0.5">Q{pad2(n)}</span>
        <div className="col-span-12 md:col-span-11">
          <p className="t-body max-w-[72ch] font-bold !text-ink-strong">{question}</p>
          <div className="prose-lab mt-4">{children}</div>
        </div>
      </div>
    </section>
  );
}

/** A slot for a value the student must measure in their own run. */
export function Fill({ children }: { children: React.ReactNode }) {
  return (
    <span className="border-b border-dashed border-accent px-0.5 font-sans text-[0.92em] font-semibold text-accent">
      Your result: {children}
    </span>
  );
}
