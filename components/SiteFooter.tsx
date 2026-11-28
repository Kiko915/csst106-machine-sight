import { site } from "@/lib/site";
import { TransitionLink } from "@/components/transition/TransitionLink";

export function SiteFooter() {
  const facts = [
    ["Student", site.student],
    ["Section", site.section],
    ["Course", `${site.course} ${site.courseTitle}`],
    ["Instructor", site.instructor],
    ["School", site.school],
    ["Term", site.term],
  ].filter(([, v]) => v);

  return (
    <footer className="relative border-t border-mute/60 pb-[calc(var(--frame)+80px)] pt-16">
      <div className="frame-x">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-10 md:grid-cols-12">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 md:col-span-7">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="t-meta">{k}</dt>
                <dd className="t-body mt-1">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-col gap-3 md:col-span-4 md:col-start-9 md:items-end">
            <TransitionLink href="/labs" tag="index" className="t-label !text-ink-strong">
              All labs
            </TransitionLink>
            <TransitionLink href="/about" tag="about" className="t-label !text-ink-strong">
              About this project
            </TransitionLink>
            <a href={site.repo || site.github} target="_blank" rel="noreferrer" className="t-label !text-ink-strong hover:!text-accent">
              Source on GitHub
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
