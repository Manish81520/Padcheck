import { create } from "zustand";
import { type Layout } from "../domain/layouts";

import type { Stage } from "../domain/sequence";
export type Phase =
  | ""
  | "invalid"
  | "moving"
  | "playing"
  | "error"
  | "again"
  | "ask"
  | "opening"
  | "request"
  | "release";
export const zero = () => Array(19).fill(0) as number[];
export function createState() {
  const raw = {
    keys: zero(),
    axes: [0, 0, 0, 0],
    tilt: [0, 0],
    coverage: 0,
    pulse: -10,
    beat: 0,
    effect: 0,
  };
  const useSession = create(() => ({
    stage: "intro" as Stage,
    focus: -1,
    demo: false,
    reduced:
      globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ??
      false,
    sound: false,
    title: "Every movement matters.",
    hint: "",
    ready: false,
    serial: 0,
    pads: [] as string[],
    selected: -1,
    layout: "dualsense" as Layout,
    blocked: false,
    unavailable: false,
    phase: "" as Phase,
    effect: 0,
    sub: 0,
  }));
  const state = useSession.getState,
    set = useSession.setState;
  function flash() {
    raw.pulse = performance.now() * 0.001;
  }
  return { raw, state, set, useSession, flash };
}
export type SessionState = ReturnType<typeof createState>;
