"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";

export type ViewMode = "split" | "side" | "output";

export type ViewerHandle = {
  show: (input: ImageData, output: ImageData | null) => void;
  inputCanvas: () => HTMLCanvasElement | null;
  outputCanvas: () => HTMLCanvasElement | null;
};

/**
 * Input and output side by side, as a draggable before/after split, or
 * output only. Drawing is imperative (putImageData) so live video does not
 * re-render React every frame. Hovering shows a reticle and the pixel values
 * under it in both images.
 */
export function Viewer({
  mode,
  ref,
  empty,
  busy,
}: {
  mode: ViewMode;
  ref: React.Ref<ViewerHandle>;
  empty?: React.ReactNode;
  busy?: boolean;
}) {
  const inRef = useRef<HTMLCanvasElement>(null);
  const outRef = useRef<HTMLCanvasElement>(null);
  const inData = useRef<ImageData | null>(null);
  const outData = useRef<ImageData | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLDivElement>(null);
  const crossX = useRef<HTMLDivElement>(null);
  const crossY = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState<{ w: number; h: number; ow: number; oh: number } | null>(null);
  const [split, setSplit] = useState(50);
  const dragging = useRef(false);

  useImperativeHandle(
    ref,
    () => ({
      show(input, output) {
        inData.current = input;
        outData.current = output;
        for (const [canvas, img] of [
          [inRef.current, input],
          [outRef.current, output],
        ] as const) {
          if (!canvas || !img) continue;
          if (canvas.width !== img.width || canvas.height !== img.height) {
            canvas.width = img.width;
            canvas.height = img.height;
          }
          canvas.getContext("2d")!.putImageData(img, 0, 0);
        }
        const ow = output?.width ?? input.width;
        const oh = output?.height ?? input.height;
        setDims((d) =>
          d && d.w === input.width && d.h === input.height && d.ow === ow && d.oh === oh ? d : { w: input.width, h: input.height, ow, oh },
        );
      },
      inputCanvas: () => inRef.current,
      outputCanvas: () => outRef.current,
    }),
    [],
  );

  const readout = useCallback((clientX: number, clientY: number, target: HTMLElement) => {
    // In output view the probe reads the output's own pixels
    const img = mode === "output" && outData.current ? outData.current : inData.current;
    if (!img || !probe.current) return;
    const r = target.getBoundingClientRect();
    const u = (clientX - r.left) / r.width;
    const v = (clientY - r.top) / r.height;
    if (u < 0 || u > 1 || v < 0 || v > 1) return;
    const x = Math.min(img.width - 1, Math.floor(u * img.width));
    const y = Math.min(img.height - 1, Math.floor(v * img.height));
    const px = (d: ImageData | null) => {
      if (!d || d.width !== img.width) return "n/a";
      const i = (y * d.width + x) * 4;
      const [a, b, c] = [d.data[i], d.data[i + 1], d.data[i + 2]];
      return a === b && b === c ? String(a) : `${a} ${b} ${c}`;
    };
    probe.current.textContent =
      mode === "output" ? `x ${x}  y ${y}   value ${px(img)}` : `x ${x}  y ${y}   in ${px(img)}   out ${px(outData.current)}`;
    const sr = stage.current?.getBoundingClientRect();
    if (sr && crossX.current && crossY.current) {
      crossX.current.style.transform = `translateX(${clientX - sr.left}px)`;
      crossY.current.style.transform = `translateY(${clientY - sr.top}px)`;
      crossX.current.style.opacity = "1";
      crossY.current.style.opacity = "1";
    }
  }, [mode]);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = (e.target as HTMLElement).closest("canvas") ?? inRef.current;
    if (dragging.current && stage.current) {
      const r = stage.current.getBoundingClientRect();
      setSplit(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)));
    }
    if (target) readout(e.clientX, e.clientY, target as HTMLElement);
  };

  const onLeave = () => {
    if (crossX.current) crossX.current.style.opacity = "0";
    if (crossY.current) crossY.current.style.opacity = "0";
  };

  // Layout changes remount the canvases; repaint them from the last frame
  useEffect(() => {
    for (const [canvas, img] of [
      [inRef.current, inData.current],
      [outRef.current, outData.current],
    ] as const) {
      if (!canvas || !img) continue;
      canvas.width = img.width;
      canvas.height = img.height;
      canvas.getContext("2d")!.putImageData(img, 0, 0);
    }
  }, [mode]);

  useEffect(() => {
    const up = () => (dragging.current = false);
    window.addEventListener("pointerup", up);
    return () => window.removeEventListener("pointerup", up);
  }, []);

  const aspect = dims ? (mode === "output" ? dims.ow / dims.oh : dims.w / dims.h) : 4 / 3;
  const outAspect = dims ? dims.ow / dims.oh : 4 / 3;
  const frame = "relative w-full overflow-hidden bg-bg-raised";
  // object-contain letterboxes outputs whose size differs from the input
  const canvasCls = "absolute inset-0 h-full w-full object-contain";

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={stage}
        className="relative mx-auto w-full cursor-crosshair select-none"
        style={{ maxWidth: mode === "side" ? undefined : `calc(64vh * ${aspect})` }}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
      >
        {mode === "side" ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <figure className={frame} style={{ aspectRatio: aspect }}>
              <canvas ref={inRef} className={canvasCls} />
              <figcaption className="t-meta absolute left-2 top-2 bg-bg/70 px-1">Input</figcaption>
            </figure>
            <figure className={frame} style={{ aspectRatio: outAspect }}>
              <canvas ref={outRef} className={canvasCls} />
              <figcaption className="t-meta absolute left-2 top-2 bg-bg/70 px-1">Output</figcaption>
            </figure>
          </div>
        ) : (
          <div className={frame} style={{ aspectRatio: aspect }}>
            <canvas ref={inRef} className={canvasCls} style={{ visibility: mode === "output" ? "hidden" : "visible" }} />
            <canvas
              ref={outRef}
              className={canvasCls}
              style={{ clipPath: mode === "split" ? `inset(0 0 0 ${split}%)` : "none" }}
            />
            {mode === "split" ? (
              <>
                <span className="t-meta absolute left-2 top-2 bg-bg/70 px-1">Input</span>
                <span className="t-meta absolute right-2 top-2 bg-bg/70 px-1">Output</span>
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Compare input and output"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(split)}
                  onPointerDown={(e) => {
                    dragging.current = true;
                    e.preventDefault();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowLeft") setSplit((s) => Math.max(0, s - 2));
                    if (e.key === "ArrowRight") setSplit((s) => Math.min(100, s + 2));
                  }}
                  className="absolute bottom-0 top-0 z-10 w-5 -translate-x-1/2 cursor-ew-resize"
                  style={{ left: `${split}%` }}
                >
                  <div className="absolute bottom-0 left-1/2 top-0 w-px bg-accent" />
                  <div className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 border border-accent bg-bg" />
                </div>
              </>
            ) : null}
            {!dims && empty ? <div className="absolute inset-0 flex items-center justify-center p-6">{empty}</div> : null}
          </div>
        )}
        {busy ? <div className="pointer-events-none absolute right-2 bottom-2 t-meta bg-bg/80 px-1.5 text-accent">Processing</div> : null}
        <div ref={crossX} className="pointer-events-none absolute bottom-0 left-0 top-0 w-px bg-accent/60 opacity-0" />
        <div ref={crossY} className="pointer-events-none absolute left-0 right-0 top-0 h-px bg-accent/60 opacity-0" />
      </div>
      <div ref={probe} className="t-meta min-h-[1.4em] font-mono tabular-nums" aria-live="off">
        Hover the image to read pixel values
      </div>
    </div>
  );
}
