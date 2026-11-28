/* eslint-disable @next/next/no-img-element -- result images are static files of known size, shown as-is */

/**
 * A result image in lab prose, captured from the workbench. The frame keeps
 * white report figures readable on the dark page, and clicking opens the
 * full-resolution file.
 */
export function Figure({ src, caption, narrow = false }: { src: string; caption: string; narrow?: boolean }) {
  return (
    <figure className={narrow ? "max-w-[420px]" : ""}>
      <a href={src} target="_blank" rel="noreferrer" className="block border border-mute transition-colors hover:border-accent">
        <img src={src} alt={caption} loading="lazy" decoding="async" className="block h-auto w-full" />
      </a>
      <figcaption className="t-meta mt-2 max-w-[80ch]">{caption}</figcaption>
    </figure>
  );
}

/** Two or three figures side by side on wide screens. */
export function FigureGrid({ cols = 2, children }: { cols?: 2 | 3; children: React.ReactNode }) {
  return <div className={`grid grid-cols-1 gap-4 ${cols === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>{children}</div>;
}
