import { LABS, STATUS_LABEL, labHref, pad2 } from "@/lib/labs/meta";
import { TransitionLink } from "@/components/transition/TransitionLink";

/**
 * The lab index as a ruled table, shared by the home page and /labs.
 */
export function LabTable() {
  return (
    <div className="w-full">
      <div className="t-meta hidden grid-cols-12 gap-x-4 pb-3 md:grid">
        <span className="col-span-1">No.</span>
        <span className="col-span-4">Activity</span>
        <span className="col-span-5">Techniques</span>
        <span className="col-span-2 text-right">Status</span>
      </div>
      <ul className="border-t border-mute">
        {LABS.map((lab) => (
          <li key={lab.slug} className="border-b border-mute/60">
            <TransitionLink
              href={labHref(lab)}
              transitionLabel={`Lab ${pad2(lab.number)}`}
              className="group grid grid-cols-12 items-baseline gap-x-4 py-5 transition-colors"
            >
              <span className="t-meta col-span-2 md:col-span-1">{pad2(lab.number)}.</span>
              <span className="col-span-10 font-mono text-[15px] font-bold uppercase tracking-tight text-ink-strong transition-colors duration-300 group-hover:text-accent md:col-span-4 md:text-[17px]">
                {lab.title}
              </span>
              <span className="t-body col-span-10 col-start-3 mt-1 !text-[12px] text-mute-2 md:col-span-5 md:col-start-auto md:mt-0">
                {lab.techniques.join(", ")}
              </span>
              <span className="t-meta col-span-10 col-start-3 mt-1 md:col-span-2 md:col-start-auto md:mt-0 md:text-right">
                {STATUS_LABEL[lab.status]}
                <span className="ml-2 inline-block text-accent transition-transform duration-300 group-hover:translate-x-1" aria-hidden>
                  →
                </span>
              </span>
            </TransitionLink>
          </li>
        ))}
      </ul>
    </div>
  );
}
