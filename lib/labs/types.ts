/**
 * The contract every lab module implements.
 *
 * A module has two halves:
 *   - a definition (title, parameters) the workbench UI renders from, in
 *     lib/labs/modules/index.ts
 *   - a processor that turns an input image into outputs, which runs inside
 *     the CV web worker, registered in lib/workers/processors.ts
 *
 * Implementing a lab later means adding one definition and one processor.
 * The workbench, inputs, viewer, metrics and snapshots already work.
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
    };

export type ParamValue = number | string | boolean;
export type Params = Record<string, ParamValue>;

export type LabModuleDef = {
  /** Processor id in lib/workers/processors.ts */
  id: string;
  title: string;
  description: string;
  params: ParamSpec[];
  /** True for the shared preview used until a lab's own module exists */
  placeholder?: boolean;
};

export type LabOutput = { label: string; image: ImageData };

export type LabRunResult = {
  outputs: LabOutput[];
  metrics?: Record<string, string | number>;
};

export type LabProcessor = (input: ImageData, params: Params) => LabRunResult | Promise<LabRunResult>;

export function defaultParams(def: LabModuleDef): Params {
  return Object.fromEntries(def.params.map((p) => [p.key, p.default]));
}
