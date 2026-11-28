import { HOME_SECTIONS } from "@/components/home/chapters";
import { HomeStory } from "@/components/home/HomeStory";
import { HeroTitle } from "@/components/home/HeroTitle";
import { PartCallout } from "@/components/home/PartCallout";
import { ScrollButton } from "@/components/home/ScrollButton";
import { LabTable } from "@/components/lab/LabTable";
import { SiteFooter } from "@/components/SiteFooter";
import { TransitionLink } from "@/components/transition/TransitionLink";
import { LABS, labHref, pad2 } from "@/lib/labs/meta";
import { site } from "@/lib/site";

const vh = (id: string) => HOME_SECTIONS.find((s) => s.id === id)?.vh ?? 100;

export default function Home() {
  return (
    <>
      <HomeStory />
      <PartCallout />

      {/* Hero */}
      <section id="hero" className="relative min-h-[100dvh]">
        <div className="frame-x flex min-h-[100dvh] flex-col justify-between pb-[calc(var(--frame)+72px)] pt-[calc(var(--frame)+92px)]">
          <div>
            <p className="t-label mb-3 md:mb-4">
              {site.course} {site.courseTitle}
            </p>
            <HeroTitle text={site.name} className="t-display" />
          </div>

          <div className="design-grid items-end gap-y-8">
            <div className="col-span-12 md:col-span-4 xl:col-span-3">
              <p className="t-body max-w-[34ch]">
                Seven computer vision laboratory activities, compiled into one instrument. Every technique runs live in your browser.
              </p>
              <ScrollButton target="#index" tag="labs 0.98" className="t-label mt-5 !text-ink-strong">
                Skip to the labs <span className="text-accent">↓</span>
              </ScrollButton>
            </div>
            <div className="t-meta col-span-12 flex flex-col gap-0.5 md:col-span-3 md:col-start-10 md:items-end md:text-right">
              <span className="text-ink">{site.student}</span>
              <span>{site.school}</span>
              <span>{site.term}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Anatomy of a machine vision camera */}
      <section id="anatomy" className="relative" style={{ height: `${vh("anatomy")}vh` }}>
        <div className="frame-x sticky top-0 h-[100dvh]">
          <div className="design-grid h-full">
            <div data-reveal="0.04,0.36" className="max-md:-mx-3 max-md:bg-bg/80 max-md:p-3 col-span-12 col-start-1 row-start-1 mt-[22vh] self-start md:col-span-4 md:col-start-1 xl:col-span-3">
              <p className="t-label">Anatomy of an eye</p>
              <p className="t-body mt-3">
                Before any algorithm runs, light has to become numbers. A machine vision camera does it in a few centimetres: glass bends the light, an iris meters it, filters shape its spectrum and a silicon sensor counts it.
              </p>
            </div>
            <div data-reveal="0.4,0.66" className="max-md:-mx-3 max-md:bg-bg/80 max-md:p-3 col-span-12 col-start-1 row-start-1 mb-[16vh] self-end md:col-span-4 md:col-start-9 xl:col-span-3 xl:col-start-10">
              <p className="t-body">
                Each part sets a limit the software inherits. Focus decides what can be sharp, the aperture trades light for depth, and the Bayer filter means every color pixel is partly an estimate.
              </p>
            </div>
            <div data-reveal="0.62,0.99" className="col-span-12 col-start-1 row-start-1 mb-[16vh] self-end md:col-span-3">
              <p className="t-body flex items-center gap-3 !text-mute-2">
                <span className="pointer-coarse:hidden">Hover a component</span>
                <span className="hidden pointer-coarse:inline">Tap a component</span>
                <span className="inline-block h-px w-16 border-t border-dashed border-mute-2" aria-hidden />
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Photons to pixels */}
      <section id="photons" className="relative" style={{ height: `${vh("photons")}vh` }}>
        <div className="frame-x sticky top-0 h-[100dvh]">
          <div className="design-grid h-full">
            <div data-reveal="0.18,0.5" className="max-md:-mx-3 max-md:bg-bg/80 max-md:p-3 col-span-12 col-start-1 row-start-1 mt-[20vh] self-start md:col-span-4 xl:col-span-3">
              <p className="t-label">Photons to pixels</p>
              <p className="t-body mt-3">
                Each photosite counts the light that reached it during the exposure. Behind its color filter it records only one channel: red, green or blue.
              </p>
            </div>
            <div data-reveal="0.55,0.97" className="max-md:-mx-3 max-md:bg-bg/80 max-md:p-3 col-span-12 col-start-1 row-start-1 mb-[16vh] self-end md:col-span-4 md:col-start-9 xl:col-span-3 xl:col-start-10">
              <p className="t-body">
                Demosaicing estimates the two missing channels from the neighbours. The result is where every lab begins: a width × height × 3 array of numbers from 0 to 255.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* One chapter per lab */}
      {LABS.map((lab, i) => {
        const left = i % 2 === 0;
        return (
          <section key={lab.slug} id={`lab-${pad2(lab.number)}`} className="relative" style={{ height: `${vh(`lab-${pad2(lab.number)}`)}vh` }}>
            <div className="frame-x sticky top-0 h-[100dvh]">
              <div className="design-grid h-full">
                <div
                  data-reveal="0.4,0.98"
                  className={`col-span-12 col-start-1 row-start-1 max-md:-mx-3 max-md:bg-bg/80 max-md:p-3 md:col-span-4 xl:col-span-3 ${
                    left ? "mb-[17vh] self-end md:col-start-1" : "mt-[20vh] self-start md:col-start-9 xl:col-start-10"
                  }`}
                >
                  <p className="t-label">Lab {pad2(lab.number)}</p>
                  <h2 className="t-title mt-2">{lab.title}</h2>
                  <p className="t-body mt-4">{lab.summary}</p>
                  <p className="t-meta mt-4">{lab.techniques.join(", ")}</p>
                  <TransitionLink
                    href={labHref(lab)}
                    tag={`lab_${pad2(lab.number)}`}
                    transitionLabel={`Lab ${pad2(lab.number)}`}
                    className="t-label mt-6 inline-block !text-ink-strong"
                  >
                    Open lab {pad2(lab.number)} <span className="text-accent">→</span>
                  </TransitionLink>
                </div>
              </div>
            </div>
          </section>
        );
      })}

      {/* Index */}
      <section id="index" className="relative pb-32 pt-[30vh]">
        <div className="frame-x">
          <div className="mx-auto max-w-[1200px]">
            <h2 className="t-title mb-10 md:mb-14">The labs</h2>
            <LabTable />
          </div>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
