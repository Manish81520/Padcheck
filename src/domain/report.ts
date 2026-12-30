import {
  aggregate,
  limits,
  type Status,
  type Quality,
  type drift,
  type Trigger,
} from "./analyzers";
import type { Step } from "./sequence";
import type { Layout } from "./layouts";
export type DriftResult = {
  left: ReturnType<typeof drift>;
  right: ReturnType<typeof drift>;
};
export type Measurement =
  | DriftResult
  | { sectors: number; peakRadiusBySector: number[] }
  | ReturnType<Trigger["result"]>[]
  | Record<string, Status>
  | { directions: number; returned: boolean; batteryLevelCode?: number };
export interface Details {
  status: Status;
  data?: Measurement;
  quality: ReturnType<Quality["snapshot"]>;
  startedAt: string;
  endedAt: string;
}
export interface Capabilities {
  buttons: number;
  axes: number;
  dualRumble: boolean;
  motionEligible: boolean;
  extraButton: boolean;
}
export interface Metadata {
  device: string;
  layout: Layout;
  simulated: boolean;
  startedAt: string;
  endedAt?: string;
  capabilities: Capabilities | null;
}
export function buildReport(
  steps: Step[],
  log: Record<string, Details>,
  meta: Metadata,
) {
  const summary: Record<string, Status> = {};
  const status = (step: Step) => log[step.label]?.status ?? "Not tested";
  for (const group of new Set(steps.map((s) => s.group))) {
    const results = steps.filter((s) => s.group === group).map(status);
    summary[group] =
      meta.simulated && !results.every((s) => s === "Unsupported")
        ? "Not tested"
        : aggregate(results);
  }
  const values = steps.map(status);
  const definitive = (status: Status) =>
    ["Passed", "Needs attention", "Failed"].includes(status);
  // A single negative confirmation fails vibration even if other patterns remain untested.
  const feedback = log.Feedback?.data as Record<string, Status> | undefined;
  const complete =
    values.every(definitive) &&
    (!feedback || Object.values(feedback).every(definitive));
  return {
    version: 1 as const,
    ...meta,
    capabilities: meta.capabilities ? { ...meta.capabilities } : null,
    summary,
    completion: meta.simulated
      ? "Simulation"
      : complete
        ? "Complete"
        : "Partial",
    outcome: meta.simulated ? "Not tested" : aggregate(values),
    unsupported: steps
      .filter((s) => status(s) === "Unsupported")
      .map((s) => s.label),
    tests: meta.simulated
      ? ({} as Record<string, Details>)
      : structuredClone(log),
    limits: { ...limits },
    interpretation:
      "Browser and driver filtering may affect readings. Thresholds are heuristic estimates, not manufacturer specifications. Samples count browser polls.",
  };
}
export type Report = ReturnType<typeof buildReport>;
