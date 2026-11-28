"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LabMeta } from "@/lib/labs/meta";
import { pad2 } from "@/lib/labs/meta";
import { moduleForLab } from "@/lib/labs/modules";
import { defaultParams, type LabOutput, type ParamValue, type Params } from "@/lib/labs/types";
import { SAMPLES, decodeImageFile, loadSample as decodeSample, paintSample } from "@/lib/cv/samples";
import type { PhotoCredit } from "@/lib/cv/photos";
import { getCvWorker, Comlink } from "@/lib/workers/client";
import { ParamControls, PanelTitle, Segmented } from "./Controls";
import { Viewer, type ViewMode, type ViewerHandle } from "./Viewer";
import { saveComparison, saveOutput } from "./snapshot";

type SourceTab = "sample" | "upload" | "webcam" | "video";

type RunInfo = {
  outputs: LabOutput[];
  metrics: Record<string, string | number>;
  timeMs: number;
  size: string;
};

const LIVE_MAX_WIDTH = 640;

/**
 * The interactive part of every lab page: pick an input (sample, upload,
 * webcam or video file), tune the module's parameters, and compare input with
 * output. Processing runs in the CV worker; live sources process the newest
 * frame whenever the worker is free, dropping frames instead of queueing them.
 */
export function Workbench({ lab }: { lab: LabMeta }) {
  const def = useMemo(() => moduleForLab(lab.slug), [lab.slug]);
  const [params, setParams] = useState<Params>(() => defaultParams(def));
  const [tab, setTab] = useState<SourceTab>("sample");
  const [sampleId, setSampleId] = useState(SAMPLES[0].id);
  const [sourceLabel, setSourceLabel] = useState(SAMPLES[0].label);
  const [credit, setCredit] = useState<PhotoCredit | null>(SAMPLES[0].credit ?? null);
  const [still, setStill] = useState<ImageData | null>(null);
  const sampleRequest = useRef(0);
  const [live, setLive] = useState<"webcam" | "video" | null>(null);
  const [info, setInfo] = useState<RunInfo | null>(null);
  const [active, setActive] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<ViewMode>(def.defaultView ?? "split");
  const [assetNames, setAssetNames] = useState<Record<string, string>>({});
  const noInput = def.input === "none";
  const [fps, setFps] = useState<number | null>(null);

  const viewer = useRef<ViewerHandle>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const objectUrl = useRef<string | null>(null);
  const latestInput = useRef<ImageData | null>(null);
  const lastOutputs = useRef<LabOutput[]>([]);
  const activeRef = useRef(0);
  const paramsRef = useRef(params);
  const inFlight = useRef(false);
  const pending = useRef(false);
  const lastInfoAt = useRef(0);

  useEffect(() => {
    paramsRef.current = params;
    activeRef.current = active;
  }, [params, active]);

  const allowsImage = lab.inputs.includes("image") || lab.inputs.includes("imagePair");
  const tabs = useMemo(() => {
    const t: { value: SourceTab; label: string }[] = [];
    if (allowsImage) t.push({ value: "sample", label: "Samples" }, { value: "upload", label: "Upload" });
    if (lab.inputs.includes("webcam")) t.push({ value: "webcam", label: "Webcam" });
    if (lab.inputs.includes("video")) t.push({ value: "video", label: "Video" });
    return t;
  }, [allowsImage, lab.inputs]);

  /* ---------- processing ---------- */

  const paint = useCallback((input: ImageData, outputs: LabOutput[]) => {
    const out = outputs[Math.min(activeRef.current, outputs.length - 1)]?.image ?? null;
    viewer.current?.show(input, out);
  }, []);

  const process = useCallback(
    async (input: ImageData, report: boolean) => {
      if (inFlight.current) {
        pending.current = true;
        return;
      }
      inFlight.current = true;
      if (report) setBusy(true);
      try {
        const copy = new ImageData(new Uint8ClampedArray(input.data), input.width, input.height);
        const res = await getCvWorker().run(def.id, Comlink.transfer(copy, [copy.data.buffer]), paramsRef.current);
        lastOutputs.current = res.outputs;
        paint(input, res.outputs);
        // Live frames refresh the readout a few times a second, not every frame
        const now = performance.now();
        if (report || now - lastInfoAt.current > 400) {
          lastInfoAt.current = now;
          setInfo({
            outputs: res.outputs,
            metrics: res.metrics ?? {},
            timeMs: res.timeMs,
            size: `${input.width}×${input.height}`,
          });
        }
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Processing failed.");
      } finally {
        inFlight.current = false;
        if (report) setBusy(false);
        if (pending.current && latestInput.current && !live) {
          pending.current = false;
          void process(latestInput.current, true);
        }
      }
    },
    [def.id, paint, live],
  );

  // Still sources reprocess when the image or parameters change
  useEffect(() => {
    if (!still || live) return;
    latestInput.current = still;
    void process(still, true);
  }, [still, params, live, process]);

  // Repaint when switching which output is shown
  useEffect(() => {
    if (latestInput.current && lastOutputs.current.length) paint(latestInput.current, lastOutputs.current);
  }, [active, paint]);

  /* ---------- sources ---------- */

  const stopLive = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (video.current) {
      video.current.pause();
      video.current.removeAttribute("src");
      video.current.srcObject = null;
    }
    if (objectUrl.current) {
      URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = null;
    }
    setLive(null);
    setFps(null);
  }, []);

  const loadSample = useCallback(
    async (id: string) => {
      const sample = SAMPLES.find((s) => s.id === id) ?? SAMPLES[0];
      const request = ++sampleRequest.current;
      stopLive();
      setSampleId(sample.id);
      setSourceLabel(sample.label);
      setCredit(sample.credit ?? null);
      try {
        const img = await decodeSample(sample);
        // Ignore a slow load if another sample was chosen meanwhile
        if (request === sampleRequest.current) setStill(img);
      } catch {
        if (request === sampleRequest.current) setError("Could not load that sample image.");
      }
    },
    [stopLive],
  );

  // The first photo loads on the client after hydration (its label and
  // credit are already the initial state). Dataset modules start straight away.
  useEffect(() => {
    let alive = true;
    (noInput ? Promise.resolve(new ImageData(1, 1)) : decodeSample(SAMPLES[0])).then(
      (img) => {
        if (alive && sampleRequest.current === 0) setStill(img);
      },
      () => {
        if (alive) setError("Could not load the sample image.");
      },
    );
    return () => {
      alive = false;
    };
  }, [noInput]);

  useEffect(() => () => stopLive(), [stopLive]);

  const onFiles = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setError(null);
    if (file.type.startsWith("video/")) {
      startVideoFile(file);
      return;
    }
    if (!file.type.startsWith("image/")) {
      setError("That file is not an image or a video.");
      return;
    }
    try {
      stopLive();
      sampleRequest.current += 1;
      setStill(await decodeImageFile(file));
      setSourceLabel(file.name);
      setCredit(null);
    } catch {
      setError("Could not decode that image.");
    }
  };

  const startWebcam = async () => {
    setError(null);
    try {
      stopLive();
      const s = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
        audio: false,
      });
      stream.current = s;
      const v = video.current!;
      v.srcObject = s;
      await v.play();
      setSourceLabel("Webcam");
      setLive("webcam");
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      setError(
        name === "NotAllowedError"
          ? "Camera permission was denied. Allow camera access in the browser's site settings, then try again."
          : name === "NotFoundError"
            ? "No camera was found on this device."
            : "The camera could not be started.",
      );
    }
  };

  const startVideoFile = (file: File) => {
    stopLive();
    const url = URL.createObjectURL(file);
    objectUrl.current = url;
    const v = video.current!;
    v.src = url;
    v.loop = true;
    v.muted = true;
    void v.play().then(
      () => {
        setSourceLabel(file.name);
        setLive("video");
      },
      () => setError("That video could not be played in this browser."),
    );
  };

  // Live loop: grab the newest frame whenever the worker is idle
  useEffect(() => {
    if (!live) return;
    const v = video.current;
    if (!v) return;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    let stopped = false;
    let frames = 0;
    let since = performance.now();
    let handle = 0;

    const step = async () => {
      if (stopped) return;
      if (!inFlight.current && v.videoWidth > 0) {
        const scale = Math.min(1, LIVE_MAX_WIDTH / v.videoWidth);
        const w = Math.round(v.videoWidth * scale);
        const h = Math.round(v.videoHeight * scale);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        if (live === "webcam") {
          ctx.setTransform(-1, 0, 0, 1, w, 0); // mirror like a selfie view
        } else {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
        }
        ctx.drawImage(v, 0, 0, w, h);
        const frame = ctx.getImageData(0, 0, w, h);
        latestInput.current = frame;
        await process(frame, false);
        frames += 1;
        const now = performance.now();
        if (now - since > 1000) {
          setFps(Math.round((frames * 1000) / (now - since)));
          frames = 0;
          since = now;
        }
      }
      schedule();
    };
    const schedule = () => {
      if (stopped) return;
      if ("requestVideoFrameCallback" in v) handle = v.requestVideoFrameCallback(() => void step());
      else handle = requestAnimationFrame(() => void step());
    };
    schedule();
    return () => {
      stopped = true;
      if ("cancelVideoFrameCallback" in v) v.cancelVideoFrameCallback(handle);
      cancelAnimationFrame(handle);
    };
  }, [live, process]);

  /* ---------- render ---------- */

  const setParam = (key: string, value: ParamValue) => setParams((p) => ({ ...p, [key]: value }));

  const onAsset = async (key: string, file: File | undefined) => {
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      await getCvWorker().setAsset(key, Comlink.transfer(buf, [buf]));
      setAssetNames((a) => ({ ...a, [key]: file.name }));
      setParams((p) => ({ ...p }));
    } catch {
      setError("Could not read that file.");
    }
  };
  const outputs = info?.outputs ?? [];
  const activeLabel = outputs[Math.min(active, outputs.length - 1)]?.label ?? "output";

  const snapshot = (kind: "output" | "comparison") => {
    const v = viewer.current;
    if (!v) return;
    const meta = { lab, moduleTitle: def.title, outputLabel: activeLabel, params, sourceLabel };
    if (kind === "output" || noInput) saveOutput(v.outputCanvas(), meta);
    else saveComparison(v.inputCanvas(), v.outputCanvas(), meta);
  };

  return (
    <div className="not-prose my-10 border-y border-mute/70 py-8">
      {def.placeholder ? (
        <p className="t-meta mb-6 border-l border-accent pl-3">
          <span className="t-label mr-2">Preview module</span>
          Lab {pad2(lab.number)} processing is not implemented yet. Inputs, live video, the viewer and export already work.
        </p>
      ) : null}
      {def.note ? <p className="t-meta mb-6 max-w-[80ch] border-l border-mute-2 pl-3">{def.note}</p> : null}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Input */}
        {noInput ? (
          <div className="lg:col-span-3">
            <PanelTitle>Data</PanelTitle>
            <dl className="flex flex-col gap-3">
              {Object.entries(info?.metrics ?? {})
                .filter(([k]) => /Samples|Train/.test(k))
                .map(([k, v]) => (
                  <div key={k}>
                    <dt className="t-meta">{k}</dt>
                    <dd className="t-body mt-0.5 !text-[12px]">{v}</dd>
                  </div>
                ))}
            </dl>
            {busy && !info ? <p className="t-meta mt-4 text-accent">Loading the dataset and computing PCA…</p> : null}
            {error ? (
              <p role="alert" className="t-body mt-3 border-l border-accent pl-3 !text-[12px] !text-ink">
                {error}
              </p>
            ) : null}
          </div>
        ) : (
        <div className="lg:col-span-3">
          <PanelTitle>Input</PanelTitle>
          <Segmented label="Input source" value={tab} options={tabs} onChange={setTab} />

          <div className="mt-4">
            {tab === "sample" ? (
              <div className="grid grid-cols-2 gap-2">
                {SAMPLES.map((s) => {
                  const on = !live && sampleId === s.id && sourceLabel === s.label;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => void loadSample(s.id)}
                      title={s.caption}
                      className={`group cursor-pointer text-left transition-colors active:translate-y-px ${on ? "" : "opacity-70 hover:opacity-100"}`}
                    >
                      <span className={`block overflow-hidden border ${on ? "border-accent" : "border-mute"}`}>
                        {s.src ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={s.src} alt="" loading="lazy" decoding="async" className="block aspect-[4/3] w-full bg-bg-raised object-cover" />
                        ) : (
                          <canvas
                            width={160}
                            height={120}
                            aria-hidden
                            className="block aspect-[4/3] w-full bg-bg-raised"
                            ref={(el) => {
                              if (el && !el.dataset.drawn) {
                                paintSample(s, el);
                                el.dataset.drawn = "1";
                              }
                            }}
                          />
                        )}
                      </span>
                      <span className={`t-meta mt-1 block ${on ? "!text-accent" : ""}`}>{s.label}</span>
                    </button>
                  );
                })}
              </div>
            ) : null}

            {tab === "upload" ? (
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  void onFiles(e.dataTransfer.files);
                }}
                className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-2 border border-dashed border-mute-2 p-4 text-center transition-colors hover:border-accent"
              >
                <span className="t-label !text-ink-strong">Drop an image here</span>
                <span className="t-meta">or click to choose. PNG, JPG or WebP. Processed locally, never uploaded.</span>
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => void onFiles(e.target.files)} />
              </label>
            ) : null}

            {tab === "webcam" ? (
              <div className="flex flex-col gap-3">
                <p className="t-meta">Frames are processed live on this device. Nothing is recorded or sent.</p>
                {live === "webcam" ? (
                  <button type="button" onClick={stopLive} className="cursor-pointer border border-mute px-3 py-2 text-left t-label !text-ink-strong hover:border-accent active:translate-y-px">
                    Stop webcam
                  </button>
                ) : (
                  <button type="button" onClick={() => void startWebcam()} className="cursor-pointer border border-accent bg-accent px-3 py-2 text-left t-label !text-bg active:translate-y-px">
                    Start webcam
                  </button>
                )}
              </div>
            ) : null}

            {tab === "video" ? (
              <div className="flex flex-col gap-3">
                <label className="flex cursor-pointer flex-col gap-1 border border-dashed border-mute-2 p-4 transition-colors hover:border-accent">
                  <span className="t-label !text-ink-strong">Choose a video file</span>
                  <span className="t-meta">MP4 or WebM. It loops while the module processes each frame.</span>
                  <input type="file" accept="video/*" className="sr-only" onChange={(e) => void onFiles(e.target.files)} />
                </label>
                {live === "video" ? (
                  <button type="button" onClick={stopLive} className="cursor-pointer border border-mute px-3 py-2 text-left t-label !text-ink-strong hover:border-accent active:translate-y-px">
                    Stop video
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          <p className="t-meta mt-4">
            Source <span className="text-ink">{sourceLabel}</span>
          </p>
          {credit && !live ? (
            <p className="t-meta mt-1">
              Photo by {credit.author},{" "}
              <a href={credit.source} target="_blank" rel="noreferrer" className="underline decoration-mute underline-offset-2 hover:text-accent">
                {credit.license}
              </a>
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="t-body mt-3 border-l border-accent pl-3 !text-[12px] !text-ink">
              {error}
            </p>
          ) : null}
          <video ref={video} playsInline muted className="hidden" />
        </div>
        )}

        {/* Viewer */}
        <div className="lg:col-span-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <PanelTitle>
              <span className="text-ink-strong">{def.title}</span>
            </PanelTitle>
            {noInput ? null : (
            <div className="w-[200px]">
              <Segmented
                label="View mode"
                value={mode}
                onChange={setMode}
                options={[
                  { value: "split", label: "Split" },
                  { value: "side", label: "Side" },
                  { value: "output", label: "Output" },
                ]}
              />
            </div>
            )}
          </div>
          <Viewer ref={viewer} mode={mode} busy={busy} empty={<span className="t-meta">Choose an input to begin.</span>} />
          {outputs.length > 1 ? (
            <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Outputs">
              {outputs.map((o, i) => (
                <button
                  key={o.label + i}
                  type="button"
                  role="tab"
                  aria-selected={i === active}
                  onClick={() => setActive(i)}
                  className={`cursor-pointer border px-2.5 py-1 font-mono text-[11px] transition-colors active:translate-y-px ${
                    i === active ? "border-accent text-accent" : "border-mute text-ink hover:text-accent"
                  }`}
                >
                  {String(i + 1).padStart(2, "0")} {o.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Parameters and metrics */}
        <div className="flex flex-col gap-8 lg:col-span-3">
          <div>
            <div className="flex items-baseline justify-between">
              <PanelTitle>Parameters</PanelTitle>
              <button type="button" onClick={() => setParams(defaultParams(def))} className="t-meta cursor-pointer hover:!text-accent">
                Reset
              </button>
            </div>
            <ParamControls specs={def.params} values={params} onChange={setParam} />
            {def.assets?.map((a) => (
              <div key={a.key} className="mt-5 flex flex-col gap-2">
                <span className="t-meta !text-ink">{a.label}</span>
                <label className="cursor-pointer border border-dashed border-mute-2 px-3 py-2 font-mono text-[11px] text-ink transition-colors hover:border-accent">
                  {assetNames[a.key] ?? "Choose file"}
                  <input type="file" accept={a.accept} className="sr-only" onChange={(e) => void onAsset(a.key, e.target.files?.[0])} />
                </label>
                <span className="t-meta">{a.help}</span>
              </div>
            ))}
          </div>

          <div>
            <PanelTitle>Readout</PanelTitle>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
              {[
                ...(noInput ? [] : [["Resolution", info?.size ?? "n/a"]]),
                ["Process", info ? `${info.timeMs.toFixed(1)} ms` : "n/a"],
                ...(live ? [["Live", fps != null ? `${fps} fps` : "starting"]] : []),
                ...Object.entries(info?.metrics ?? {}),
              ].map(([k, v]) => (
                <div key={String(k)} className="contents">
                  <dt className="t-meta">{k}</dt>
                  <dd className="text-right font-mono text-[12px] tabular-nums text-ink-strong">{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div>
            <PanelTitle>Export</PanelTitle>
            <div className="flex flex-col gap-2">
              <button type="button" onClick={() => snapshot("output")} disabled={!info} className="cursor-pointer border border-mute px-3 py-2 text-left t-label !text-ink-strong transition-colors hover:border-accent disabled:cursor-not-allowed disabled:opacity-40 active:translate-y-px">
                Save output PNG
              </button>
              <button type="button" onClick={() => snapshot("comparison")} disabled={!info} className="cursor-pointer border border-mute px-3 py-2 text-left t-label !text-ink-strong transition-colors hover:border-accent disabled:cursor-not-allowed disabled:opacity-40 active:translate-y-px">
                Save figure for report
              </button>
              <p className="t-meta">The figure places input and output side by side with a caption of the settings used.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
