import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { LABS, STATUS_LABEL, getLab, pad2 } from "@/lib/labs/meta";
import { LabHeroTracker, SectionNav } from "@/components/lab/LabChrome";
import { PrevNext } from "@/components/lab/PrevNext";
import { Answer, Fill, QuestionsNote } from "@/components/lab/Questions";
import { Workbench } from "@/components/lab/workbench/Workbench";
import { SiteFooter } from "@/components/SiteFooter";

export function generateStaticParams() {
  return LABS.map((lab) => ({ slug: lab.slug }));
}

export async function generateMetadata({ params }: PageProps<"/labs/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const lab = getLab(slug);
  if (!lab) return {};
  return { title: `Lab ${pad2(lab.number)} ${lab.title}`, description: lab.summary };
}

const INPUT_LABEL = { image: "Image", imagePair: "Image pair", video: "Video file", webcam: "Webcam" } as const;

/**
 * The App Shell (shared by every lab URL) is just the layout; the lab itself
 * resolves inside Suspense, behind the iris shutter, during navigation.
 */
export default function LabPage({ params }: PageProps<"/labs/[slug]">) {
  return (
    <Suspense fallback={<div className="min-h-[100dvh]" />}>
      <LabContent params={params} />
    </Suspense>
  );
}

async function LabContent({ params }: Pick<PageProps<"/labs/[slug]">, "params">) {
  const { slug } = await params;
  const lab = getLab(slug);
  if (!lab) notFound();

  const { default: Content } = await import(`@/content/labs/${lab.slug}.mdx`);

  return (
    <>
      <LabHeroTracker />

      <header id="lab-hero" className="frame-x relative flex min-h-[100dvh] flex-col justify-between pb-[calc(var(--frame)+40px)] pt-[calc(var(--frame)+96px)]">
        <div className="max-w-[min(100%,980px)]">
          <p className="t-label">
            Lab {pad2(lab.number)}
            <span className="ml-3 text-mute-2">Week {lab.week}</span>
            <span className="ml-3 text-mute-2">{STATUS_LABEL[lab.status]}</span>
          </p>
          <h1 className="t-display mt-4 !text-[calc(var(--s)*64)] md:!text-[calc(var(--s)*104)]">{lab.title}</h1>
          <p className="t-body mt-8 max-w-[44ch]">{lab.summary}</p>
        </div>

        <dl className="mt-16 grid grid-cols-2 gap-x-6 gap-y-6 border-t border-mute pt-5 md:grid-cols-12">
          <div className="col-span-2 md:col-span-5">
            <dt className="t-meta">Techniques</dt>
            <dd className="t-body mt-1">{lab.techniques.join(", ")}</dd>
          </div>
          <div className="md:col-span-3">
            <dt className="t-meta">Tools</dt>
            <dd className="t-body mt-1">{lab.tools.join(", ")}</dd>
          </div>
          <div className="md:col-span-2">
            <dt className="t-meta">Inputs</dt>
            <dd className="t-body mt-1">{lab.inputs.map((i) => INPUT_LABEL[i]).join(", ")}</dd>
          </div>
          <div className="md:col-span-2 md:text-right">
            <dt className="t-meta">Status</dt>
            <dd className="t-body mt-1">{STATUS_LABEL[lab.status]}</dd>
          </div>
        </dl>
      </header>

      <div className="frame-x relative bg-bg pb-10 pt-20">
        <div className="mx-auto grid max-w-[1400px] grid-cols-1 gap-x-10 lg:grid-cols-12">
          <aside className="hidden lg:col-span-2 lg:block">
            <SectionNav current={lab} />
          </aside>

          <div className="lg:col-span-10">
            <section id="overview" className="scroll-mt-28">
              <h2 className="t-title !text-[26px] md:!text-[32px]">Overview</h2>
              <p className="t-meta mt-4">
                Lab sheet topic <span className="text-ink">{lab.topic}</span>
              </p>
              <p className="t-label mt-8">Objectives</p>
              <ol className="mt-4 border-t border-mute/70">
                {lab.objectives.map((o, i) => (
                  <li key={i} className="grid grid-cols-12 gap-x-4 border-b border-mute/40 py-3">
                    <span className="t-meta col-span-2 pt-0.5 md:col-span-1">{pad2(i + 1)}</span>
                    <span className="t-body col-span-10 max-w-[72ch] md:col-span-11">{o}</span>
                  </li>
                ))}
              </ol>
              <p className="t-label mt-10">Deliverables</p>
              <ul className="mt-4 border-t border-mute/70">
                {lab.deliverables.map((d, i) => (
                  <li key={i} className="grid grid-cols-12 gap-x-4 border-b border-mute/40 py-3">
                    <span className="t-meta col-span-2 pt-0.5 md:col-span-1" aria-hidden>
                      ▪
                    </span>
                    <span className="t-body col-span-10 max-w-[72ch] md:col-span-11">{d}</span>
                  </li>
                ))}
              </ul>
            </section>

            <article className="prose-lab mt-6">
              <Content
                components={{
                  Workbench: () => <Workbench lab={lab} />,
                  QuestionsNote: () => <QuestionsNote lab={lab} />,
                  Answer: ({ n, children }: { n: number; children: React.ReactNode }) => (
                    <Answer lab={lab} n={n}>
                      {children}
                    </Answer>
                  ),
                  Fill,
                }}
              />
            </article>

            <PrevNext lab={lab} />
          </div>
        </div>
      </div>

      <SiteFooter />
    </>
  );
}
