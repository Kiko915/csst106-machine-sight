import { pad2, type LabMeta } from "@/lib/labs/meta";

/**
 * The questions from the lab sheet, rendered inside the MDX "Questions"
 * section. Answers go in the report (or on paper, when the sheet says so).
 */
export function Questions({ lab }: { lab: LabMeta }) {
  return (
    <div className="not-prose">
      {lab.questionsNote ? <p className="t-meta mb-4">{lab.questionsNote}</p> : null}
      <ol className="border-t border-mute/70">
        {lab.questions.map((q, i) => (
          <li key={i} className="grid grid-cols-12 gap-x-4 border-b border-mute/40 py-3">
            <span className="t-meta col-span-2 pt-0.5 md:col-span-1">Q{pad2(i + 1)}</span>
            <span className="t-body col-span-10 max-w-[72ch] md:col-span-11">{q}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
