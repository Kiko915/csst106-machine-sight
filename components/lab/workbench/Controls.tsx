"use client";

import type { ParamSpec, ParamValue, Params } from "@/lib/labs/types";

/**
 * Schema-driven parameter controls. Sharp corners, hairlines and mono values,
 * matching the HUD. Labels sit above their controls.
 */
export function ParamControls({
  specs,
  values,
  onChange,
}: {
  specs: ParamSpec[];
  values: Params;
  onChange: (key: string, value: ParamValue) => void;
}) {
  if (specs.length === 0) return <p className="t-meta">This module has no parameters.</p>;
  return (
    <div className="flex flex-col gap-5">
      {specs.map((spec) => {
        const id = `param-${spec.key}`;
        if (spec.kind === "slider") {
          const v = Number(values[spec.key]);
          const pct = ((v - spec.min) / (spec.max - spec.min)) * 100;
          return (
            <div key={spec.key} className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between">
                <label htmlFor={id} className="t-meta !text-ink">
                  {spec.label}
                </label>
                <span className="font-mono text-[12px] tabular-nums text-ink-strong">
                  {Number.isInteger(spec.step) ? v : v.toFixed(2)}
                  {spec.unit ?? ""}
                </span>
              </div>
              <input
                id={id}
                type="range"
                min={spec.min}
                max={spec.max}
                step={spec.step}
                value={v}
                onChange={(e) => onChange(spec.key, Number(e.target.value))}
                className="ms-range"
                style={{ "--pct": `${pct}%` } as React.CSSProperties}
              />
            </div>
          );
        }
        if (spec.kind === "select") {
          const segmented = spec.options.length <= 4;
          return (
            <div key={spec.key} className="flex flex-col gap-2">
              <span id={`${id}-label`} className="t-meta !text-ink">
                {spec.label}
              </span>
              {segmented ? (
                <div role="radiogroup" aria-labelledby={`${id}-label`} className="flex border border-mute">
                  {spec.options.map((o) => {
                    const on = values[spec.key] === o.value;
                    return (
                      <button
                        key={o.value}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => onChange(spec.key, o.value)}
                        className={`flex-1 cursor-pointer border-r border-mute px-2 py-1.5 font-mono text-[11px] transition-colors last:border-r-0 active:translate-y-px ${
                          on ? "bg-ink-strong text-bg" : "text-ink hover:text-accent"
                        }`}
                      >
                        {o.label}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <select
                  id={id}
                  aria-labelledby={`${id}-label`}
                  value={String(values[spec.key])}
                  onChange={(e) => onChange(spec.key, e.target.value)}
                  className="border border-mute bg-bg px-2 py-1.5 font-mono text-[12px] text-ink-strong"
                >
                  {spec.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          );
        }
        if (spec.kind === "text") {
          return (
            <div key={spec.key} className="flex flex-col gap-2">
              <label htmlFor={id} className="t-meta !text-ink">
                {spec.label}
              </label>
              <input
                id={id}
                type="text"
                value={String(values[spec.key] ?? "")}
                placeholder={spec.placeholder}
                onChange={(e) => onChange(spec.key, e.target.value)}
                className="border border-mute bg-bg px-2 py-1.5 font-mono text-[12px] text-ink-strong placeholder:text-mute-2"
              />
            </div>
          );
        }
        const on = Boolean(values[spec.key]);
        return (
          <label key={spec.key} htmlFor={id} className="flex cursor-pointer items-center justify-between">
            <span className="t-meta !text-ink">{spec.label}</span>
            <input
              id={id}
              type="checkbox"
              checked={on}
              onChange={(e) => onChange(spec.key, e.target.checked)}
              className="h-3.5 w-3.5 cursor-pointer appearance-none border border-mute-2 checked:border-accent checked:bg-accent"
            />
          </label>
        );
      })}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  const cols = options.length > 3 ? 2 : options.length;
  return (
    <div
      role="tablist"
      aria-label={label}
      className="grid gap-px border border-mute bg-mute"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(o.value)}
            className={`cursor-pointer whitespace-nowrap px-2.5 py-1.5 font-sans text-[11px] font-semibold transition-colors active:translate-y-px ${
              on ? "bg-ink-strong text-bg" : "bg-bg text-ink hover:text-accent"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function PanelTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="t-label mb-4">{children}</h3>;
}
