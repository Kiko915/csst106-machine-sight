import { LABS, labHref, pad2, type LabMeta } from "@/lib/labs/meta";
import { TransitionLink } from "@/components/transition/TransitionLink";

export function PrevNext({ lab }: { lab: LabMeta }) {
  const i = LABS.findIndex((l) => l.slug === lab.slug);
  const prev = LABS[i - 1];
  const next = LABS[i + 1];
  return (
    <nav aria-label="Previous and next lab" className="mt-24 grid grid-cols-2 border-t border-mute">
      <div className="border-r border-mute py-8 pr-6">
        {prev ? (
          <TransitionLink href={labHref(prev)} transitionLabel={`Lab ${pad2(prev.number)}`} className="group block">
            <span className="t-meta">Previous, lab {pad2(prev.number)}</span>
            <span className="mt-2 block font-mono text-[16px] font-bold uppercase leading-tight text-ink-strong transition-colors group-hover:text-accent md:text-[22px]">
              {prev.title}
            </span>
          </TransitionLink>
        ) : (
          <TransitionLink href="/" className="group block">
            <span className="t-meta">Back to</span>
            <span className="mt-2 block font-mono text-[16px] font-bold uppercase leading-tight text-ink-strong transition-colors group-hover:text-accent md:text-[22px]">
              Home
            </span>
          </TransitionLink>
        )}
      </div>
      <div className="py-8 pl-6 text-right">
        {next ? (
          <TransitionLink href={labHref(next)} transitionLabel={`Lab ${pad2(next.number)}`} className="group block">
            <span className="t-meta">Next, lab {pad2(next.number)}</span>
            <span className="mt-2 block font-mono text-[16px] font-bold uppercase leading-tight text-ink-strong transition-colors group-hover:text-accent md:text-[22px]">
              {next.title}
            </span>
          </TransitionLink>
        ) : (
          <TransitionLink href="/labs" className="group block">
            <span className="t-meta">See</span>
            <span className="mt-2 block font-mono text-[16px] font-bold uppercase leading-tight text-ink-strong transition-colors group-hover:text-accent md:text-[22px]">
              All labs
            </span>
          </TransitionLink>
        )}
      </div>
    </nav>
  );
}
