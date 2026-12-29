import { create } from "zustand";
import { layouts, type Layout } from "../hardware/layouts";
export const names = layouts.dualsense.names;
export type Stage =
  | "intro"
  | "connect"
  | "button"
  | "rotate"
  | "drift"
  | "trigger"
  | "vibrate"
  | "motion"
  | "result";
export const zero = () => Array(19).fill(0) as number[];
export const raw = {
  keys: zero(),
  axes: [0, 0, 0, 0],
  tilt: [0, 0],
  coverage: 0,
  pulse: -10,
  beat: 0,
  effect: 0,
};
export const useSession = create(() => ({
  stage: "intro" as Stage,
  focus: -1,
  demo: false,
  reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
  sound: false,
  title: "Every movement matters.",
  hint: "",
  ready: false,
  serial: 0,
  pads: [] as string[],
  selected: -1,
  layout: "dualsense" as Layout,
  blocked: false,
  phase: "",
  effect: 0,
  sub: 0,
}));
export const state = useSession.getState,
  set = useSession.setState;
export function flash() {
  raw.pulse = performance.now() * 0.001;
}
