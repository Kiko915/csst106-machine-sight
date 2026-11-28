import type { MDXComponents } from "mdx/types";
import { Kernel } from "@/components/lab/Kernel";
import { Callout } from "@/components/lab/Callout";
import { Figure, FigureGrid } from "@/components/lab/Figure";

const slug = (children: React.ReactNode) =>
  String(Array.isArray(children) ? children.join("") : children)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

/**
 * Global MDX element mapping for lab prose. `## Heading` becomes a section
 * anchor the lab page's section nav can jump to.
 */
const components: MDXComponents = {
  h2: ({ children }) => (
    <h2 id={slug(children)} className="t-title scroll-mt-28 !text-[26px] md:!text-[32px]" data-section>
      {children}
    </h2>
  ),
  Kernel,
  Callout,
  Figure,
  FigureGrid,
};

export function useMDXComponents(): MDXComponents {
  return components;
}
