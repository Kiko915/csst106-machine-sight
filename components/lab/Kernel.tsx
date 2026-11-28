/**
 * A convolution kernel or small matrix, rendered as a grid of values.
 * Usage in MDX: <Kernel label="Sobel Gx" values={[[-1,0,1],[-2,0,2],[-1,0,1]]} />
 */
export function Kernel({ label, values }: { label?: string; values: (number | string)[][] }) {
  return (
    <figure className="inline-block align-top">
      <div
        className="grid border-l border-r border-ink/60 px-3 py-1 font-mono text-[12px] text-ink-strong"
        style={{ gridTemplateColumns: `repeat(${values[0]?.length ?? 1}, minmax(2.4em, auto))` }}
      >
        {values.flat().map((v, i) => (
          <span key={i} className="py-0.5 text-right tabular-nums">
            {v}
          </span>
        ))}
      </div>
      {label ? <figcaption className="t-meta mt-2">{label}</figcaption> : null}
    </figure>
  );
}
