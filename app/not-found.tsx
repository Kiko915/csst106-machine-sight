import { TransitionLink } from "@/components/transition/TransitionLink";

export default function NotFound() {
  return (
    <section className="frame-x flex min-h-[100dvh] flex-col justify-center">
      <p className="t-label">Error 404</p>
      <h1 className="t-display mt-4 !text-[calc(var(--s)*80)] md:!text-[calc(var(--s)*140)]">No signal</h1>
      <p className="t-body mt-6 max-w-[40ch]">There is nothing at this address. The labs are one click away.</p>
      <TransitionLink href="/labs" tag="labs" className="t-label mt-8 inline-block !text-ink-strong">
        All labs <span className="text-accent">→</span>
      </TransitionLink>
    </section>
  );
}
