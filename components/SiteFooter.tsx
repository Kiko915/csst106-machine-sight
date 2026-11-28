import { site } from "@/lib/site";
import { TransitionLink } from "@/components/transition/TransitionLink";
import { FooterDrop } from "@/components/footer/FooterDrop";

/**
 * Closing section on every page. The facts and links sit at the top; below
 * them, computer vision objects fall and pile up in a small physics scene.
 */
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
    <footer className="relative flex min-h-[92dvh] flex-col overflow-hidden border-t border-mute/60 bg-bg">
      <FooterDrop />
      <div className="frame-x pointer-events-none relative pt-16">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-10 md:grid-cols-12">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 md:col-span-7">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="t-meta">{k}</dt>
                <dd className="t-body mt-1">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="pointer-events-auto flex flex-col gap-3 md:col-span-4 md:col-start-9 md:items-end">
            <TransitionLink href="/labs" tag="index" className="t-label !text-ink-strong">
              All labs
            </TransitionLink>
            <TransitionLink href="/about" tag="about" className="t-label !text-ink-strong">
              About this project
            </TransitionLink>
            <a href={site.repo || site.github} target="_blank" rel="noreferrer" className="t-label !text-ink-strong hover:!text-accent">
              Source on GitHub
            </a>
            <p className="t-meta mt-4 max-w-[30ch] !text-mute-2 md:text-right">
              <span className="pointer-coarse:hidden">Click to drop another object. Move the pointer through the pile to push it.</span>
              <span className="hidden pointer-coarse:inline">Tap to drop another object.</span>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
