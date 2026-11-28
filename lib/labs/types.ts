/**
 * The contract every lab module implements.
 *
 * A module has two halves:
 *   - a definition (title, parameters) the workbench UI renders from, in
 *     lib/labs/modules/index.ts
 *   - a processor that turns an input image into outputs, which runs inside
 *     the CV web worker, registered in lib/workers/processors.ts
 */

export type ParamSpec =
  | {
      kind: "slider";
      key: string;
      label: string;
      min: number;
      max: number;
      step: number;
      default: number;
      unit?: string;
    }
  | {
      kind: "select";
      key: string;
      label: string;
      options: { value: string; label: string }[];
      default: string;
    }
  | {
      kind: "toggle";
      key: string;
      label: string;
      default: boolean;
    }
  | {
      kind: "text";
      key: string;
      label: string;
      default: string;
      placeholder?: string;
    };

export type ParamValue = number | string | boolean;
export type Params = Record<string, ParamValue>;

/** A file the user can hand to the module, such as a trained model. */
export type AssetSpec = {
  key: string;
  label: string;
  accept: string;
  help: string;
};

export type LabModuleDef = {
  /** Processor id in lib/workers/processors.ts */
  id: string;
  title: string;
  description: string;
  params: ParamSpec[];
  /** "none" for modules that work on a built-in dataset instead of an image */
  input?: "image" | "none";
  /** Viewer layout to start in */
  defaultView?: "split" | "side" | "output";
  /** Files the user may upload for this module */
  assets?: AssetSpec[];
  /** Short note shown above the workbench (downloads, data sources) */
  note?: string;
  /** True for the shared preview used until a lab's own module exists */
  placeholder?: boolean;
};

export type LabOutput = { label: string; image: ImageData };

export type LabRunResult = {
  outputs: LabOutput[];
  metrics?: Record<string, string | number>;
};

export type ProcessorContext = {
  /** Files uploaded through the module's asset inputs, by key */
  assets: Map<string, ArrayBuffer>;
};

export type LabProcessor = (
  input: ImageData,
  params: Params,
  ctx: ProcessorContext,
) => LabRunResult | Promise<LabRunResult>;

export function defaultParams(def: LabModuleDef): Params {
  return Object.fromEntries(def.params.map((p) => [p.key, p.default]));
}
