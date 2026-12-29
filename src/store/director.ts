import { raw, state, set, flash, zero, type Stage } from "./session";
import {
  Circle,
  drift,
  Trigger,
  Press,
  limits,
  aggregate,
  type Status,
} from "../diagnostics/analyzers";
import { sample, gamepads } from "../hardware/GamepadManager";
import { openMotion, closeMotion, motion } from "../hardware/HIDManager";
import { stop, capable, play, effects } from "../hardware/HapticManager";
import { cue } from "../audio/cues";
import { identify, layouts, type Layout } from "../hardware/layouts";
const order = [0, 1, 3, 2, 12, 15, 13, 14, 4, 5, 10, 11, 9, 8, 16, 17];
type Step = {
  stage: Stage;
  id: number;
  label: string;
  group: string;
  title: string;
};
function sequence(layout: Layout) {
  const { labels, prompts } = layouts[layout];
  const steps: Step[] = order.map((id) => ({
    stage: "button",
    id,
    label: labels[id],
    group: "Buttons",
    title: "Press " + prompts[id],
  }));
  for (const [i, which] of ["left", "right"].entries())
    steps.push({
      stage: "rotate",
      id: 10 + i,
      label: which + " stick",
      group: "Analog sticks",
      title: "Rotate the " + which + " stick slowly.",
    });
  steps.push({
    stage: "drift",
    id: -1,
    label: "Resting position",
    group: "Stick drift",
    title: "Release both sticks.",
  });
  for (const [i, label] of [labels[6], labels[7], "Both"].entries())
    steps.push({
      stage: "trigger",
      id: i === 2 ? -1 : 6 + i,
      label,
      group: "Trigger range",
      title:
        i === 2
          ? "Press both triggers together."
          : "Slowly squeeze " + label + ".",
    });
  steps.push(
    {
      stage: "vibrate",
      id: -1,
      label: "Feedback",
      group: "Vibration",
      title: "Hold your controller.",
    },
    {
      stage: "motion",
      id: -1,
      label: "Tilt",
      group: "Motion sensors",
      title: "Tilt your controller.",
    },
  );
  return steps;
}
let steps = sequence("dualsense");
let auto = true;
export function selectLayout(layout: Layout) {
  if (state().stage !== "connect") return;
  auto = false;
  set({ layout });
}
export function exitTest() {
  connect();
  auto = false;
}
const motionPrompts = [
  "Tilt left.",
  "Tilt right.",
  "Tilt forward.",
  "Tilt backward.",
  "Return to center.",
];
type Details = { status: Status; data?: unknown };
let log: Record<string, Details> = {},
  pad: Gamepad | undefined,
  device = "",
  index = 0,
  entered = 0,
  simulate = -1,
  wait = 0,
  press = new Press(),
  circle = new Circle(),
  samples: number[][] = [],
  triggers = [new Trigger(), new Trigger()],
  started = 0,
  stepTime = 0,
  base = [0, 0],
  moves = 0;
let previous = "",
  padList: Gamepad[] = [],
  taps = new Map<number, number>(),
  vibes: Record<string, Status> = {};
const now = () => performance.now();
const testing = () => !["intro", "connect", "result"].includes(state().stage);
function go(stage: Stage, title: string, hint = "", focus = -1, phase = "") {
  entered = now();
  simulate = -1;
  wait = 0;
  started = 0;
  raw.coverage = 0;
  raw.beat = 0;
  if (state().demo) {
    raw.keys = zero();
    raw.axes = [0, 0, 0, 0];
    raw.tilt = [0, 0];
    taps.clear();
  }
  set({ stage, title, hint, focus, phase, serial: state().serial + 1, sub: 0 });
}
export function connect(message = "USB or Bluetooth") {
  stop();
  closeMotion();
  pad = undefined;
  auto = true;
  raw.keys = zero();
  raw.axes = [0, 0, 0, 0];
  raw.tilt = [0, 0];
  set({ demo: false, selected: -1 });
  go("connect", "Connect your controller.", message);
}
export function start(p?: Gamepad) {
  if (p && p.mapping !== "standard") return;
  stop();
  closeMotion();
  const layout = (p && identify(p.id)) || state().layout;
  steps = sequence(layout);
  raw.keys = zero();
  raw.axes = [0, 0, 0, 0];
  raw.tilt = [0, 0];
  pad = p;
  device = p?.id ?? "Demo simulation";
  set({ layout, demo: !p, selected: p?.index ?? -1, effect: 0 });
  raw.effect = 0;
  log = {};
  vibes = {};
  triggers = [new Trigger(), new Trigger()];
  index = 0;
  flash();
  cue("shimmer");
  enter();
}
export function choose(index: number) {
  if (padList[index]) start(padList[index]);
}
function supported(step: Step) {
  if (step.stage === "motion" && state().layout === "xbox") return false;
  if (!pad) return true;
  if (step.stage === "button")
    return (
      step.id < pad.buttons.length &&
      (step.id !== 17 || identify(pad.id) === state().layout)
    );
  if (["rotate", "drift"].includes(step.stage)) return pad.axes.length >= 4;
  if (step.stage === "trigger") return pad.buttons.length >= 8;
  if (step.stage === "vibrate") return capable(pad);
  if (step.stage === "motion")
    return (
      "hid" in navigator &&
      /dualsense|0ce6/i.test(pad.id) &&
      padList.length === 1
    );
  return true;
}
function enter() {
  while (index < steps.length && !supported(steps[index])) {
    log[steps[index].label] = { status: "Unsupported" };
    index++;
  }
  if (index === steps.length) {
    stop();
    closeMotion();
    go("result", "Testing complete.");
    cue("finish");
    return;
  }
  const { stage, id, title } = steps[index],
    demo = state().demo;
  press = new Press();
  circle = new Circle();
  samples = [];
  moves = 0;
  if (stage === "trigger" && id >= 0) triggers[id - 6] = new Trigger();
  const hint =
    stage === "button"
      ? demo
        ? "Tap the highlighted control or press Space"
        : "Press and release"
      : stage === "drift"
        ? "Rest the controller on a steady surface."
        : stage === "vibrate"
          ? demo
            ? "Visual preview only"
            : "Choose a vibration pattern"
          : stage === "motion"
            ? demo
              ? "Preview each movement"
              : "Allow read-only access to one DualSense via USB."
            : demo
              ? "Use Space or the preview below."
              : stage === "rotate"
                ? "Trace the full circle."
                : "";
  go(stage, title, hint, id, stage === "motion" ? "request" : "");
  if (stage === "motion") stepTime = 0;
  if (stage === "motion" && demo)
    set({ title: motionPrompts[0], phase: "moving" });
}
export function retry() {
  stop();
  closeMotion();
  enter();
}
function done(data?: unknown, status: Status = "Passed") {
  if (wait) return;
  log[steps[index].label] = { status, data };
  if (status === "Passed" || status === "Needs attention") {
    flash();
    cue("click", state().focus === 10 ? -0.45 : 0.32);
  }
  wait = now() + 320;
}
export function skip() {
  if (!testing()) return;
  stop();
  closeMotion();
  if (state().stage === "vibrate" && Object.keys(vibes).length)
    log.Feedback = { status: aggregate(Object.values(vibes)), data: vibes };
  else if (!wait)
    log[steps[index].label] = {
      status: state().phase === "error" ? "Unsupported" : "Skipped",
      data:
        state().stage === "trigger"
          ? triggers.map((t) => (t.maximum >= t.minimum ? t.result() : null))
          : undefined,
    };
  index++;
  enter();
}
export function tap(id: number) {
  if (!state().demo || wait) return;
  if (state().stage === "button") taps.set(id, now() + 240);
  else if (simulate < 0) simulate = now();
}
export function preview() {
  tap(state().focus);
}
export function setEffect(i: number) {
  raw.effect = i;
  set({ effect: i, phase: "", title: "Hold your controller." });
}
export async function vibrate() {
  const { serial, effect, demo } = state();
  set({
    phase: "playing",
    title: effect === 0 ? "Feel the heartbeat." : effects[effect],
    hint: demo ? "Visual preview only" : "Hold your controller.",
  });
  const ok = await play(pad, effect, demo, (n) => {
    raw.beat = n;
    flash();
    cue("impact");
  });
  if (serial !== state().serial || document.hidden) return;
  if (!ok) {
    set({
      phase: "error",
      title: "Vibration unavailable.",
      hint: "Retry or skip this test.",
    });
    return;
  }
  if (demo) {
    set({ phase: "again", title: "Preview complete." });
    return;
  }
  set({ phase: "ask", title: "Did you feel it?", hint: effects[effect] });
}
export function answer(yes: boolean) {
  if (state().demo || state().phase !== "ask") return;
  vibes[effects[state().effect]] = yes ? "Passed" : "Failed";
  set({
    phase: "again",
    title: yes ? "Vibration confirmed." : "No vibration felt.",
    hint: "Continue or try another pattern.",
  });
}
export function finishVibration() {
  done(
    { ...vibes },
    state().demo ? "Not tested" : aggregate(Object.values(vibes)),
  );
}
export async function enable() {
  const serial = state().serial;
  set({ phase: "opening", hint: "Waiting for USB motion data…" });
  const ok = await openMotion();
  if (state().serial !== serial) {
    closeMotion();
    return;
  }
  if (!ok)
    set({ phase: "request", hint: "No USB sensor stream. Retry or skip." });
  else stepTime = now();
}
function simulation(t: number) {
  const s = state(),
    i = s.focus;
  for (const [k, end] of taps) {
    raw.keys[k] = Number(t < end);
    if (t >= end) taps.delete(k);
  }
  if (simulate < 0) return;
  const u = Math.min(1, (t - simulate) / 1700),
    angle = u * Math.PI * 2;
  if (s.stage === "rotate") {
    raw.axes[(i - 10) * 2] = Math.cos(angle);
    raw.axes[(i - 10) * 2 + 1] = Math.sin(angle);
  }
  if (s.stage === "trigger") {
    for (const n of [6, 7])
      if (i === n || i < 0) raw.keys[n] = Math.sin(Math.PI * u);
  }
  if (s.stage === "motion") {
    const a = Math.min(1, u * 2);
    raw.tilt = [
      [-a * 0.53, 0],
      [a * 0.53, 0],
      [0, a * 0.53],
      [0, -a * 0.53],
      [0, 0],
    ][moves] || [0, 0];
  }
  if (u === 1) simulate = -1;
}
function process(t: number) {
  const s = state(),
    i = s.focus;
  if (wait) {
    if (t >= wait) {
      index++;
      cue("sweep");
      enter();
    }
    return;
  }
  if (s.demo) simulation(t);
  if (s.stage === "button") {
    if (press.add(raw.keys[i])) done();
  } else if (s.stage === "rotate") {
    const k = (i - 10) * 2;
    if (circle.add(raw.axes[k], raw.axes[k + 1]))
      done({ sectors: circle.sectors.size, peakRadiusBySector: circle.peaks });
    raw.coverage = circle.mask;
  } else if (s.stage === "drift") {
    if (t - entered < 1450) return;
    if (!started) {
      started = t;
      set({
        title: "Keep your controller still.",
        hint: "10 seconds remaining",
      });
    }
    samples.push(raw.axes.slice(0, 4));
    const seconds = Math.ceil((10000 - t + started) / 1000);
    if (seconds <= 0) {
      const readings = [0, 2].map((k) =>
        drift(samples.map((a) => a.slice(k, k + 2))),
      );
      done(
        { left: readings[0], right: readings[1] },
        readings.some((x) => x.attention) ? "Needs attention" : "Passed",
      );
    } else if (seconds !== s.sub)
      set({
        sub: seconds,
        hint: seconds + " second" + (seconds === 1 ? "" : "s") + " remaining",
      });
  } else if (s.stage === "trigger") {
    const ids = i < 0 ? [6, 7] : [i];
    if (!started && !ids.every((k) => raw.keys[k] <= limits.release)) return;
    started = 1;
    ids.forEach((k) => triggers[k - 6].add(raw.keys[k]));
    if (
      ids.every((k) => raw.keys[k] >= limits.press) &&
      s.phase !== "release"
    ) {
      flash();
      set({ title: "Release slowly.", phase: "release" });
    }
    if (
      s.phase === "release" &&
      ids.every((k) => raw.keys[k] <= limits.release) &&
      !triggers.some((v, j) => ids.includes(j + 6) && v.armed)
    ) {
      done(ids.map((k) => triggers[k - 6].result()));
    }
  } else if (s.stage === "motion") {
    if (!s.demo) {
      if (s.phase === "opening") {
        if (motion.last && t - motion.time < 300 && t - stepTime > 550) {
          base = motion.angles.slice();
          stepTime = t;
          set({
            phase: "moving",
            title: motionPrompts[0],
            hint: "Move gently, then pause.",
          });
        } else if (stepTime > entered && t - stepTime > 3000) {
          closeMotion();
          set({
            phase: "request",
            hint: "No full USB input reports. Retry or skip.",
          });
        }
        return;
      }
      if (s.phase !== "moving") return;
      if (t - motion.time > 600) {
        closeMotion();
        set({
          phase: "request",
          title: "Motion stream stopped.",
          hint: "Reconnect via USB or skip.",
        });
        moves = 0;
        return;
      }
      raw.tilt = motion.angles.map((v, k) => v - base[k]);
    }
    const [x, y] = raw.tilt;
    if (
      [x < -0.31, x > 0.31, y > 0.31, y < -0.31, Math.hypot(x, y) < 0.12][
        moves
      ] &&
      (!s.demo || simulate >= 0) &&
      t - stepTime > 350
    ) {
      simulate = -1;
      stepTime = t;
      moves++;
      flash();
      if (moves === 5)
        done({
          directions: 4,
          returned: true,
          batteryLevelCode: motion.last?.batteryLevelCode,
        });
      else set({ title: motionPrompts[moves] });
    }
  }
}
export function tick(t: number) {
  raw.beat *= 0.92;
  const s = state();
  if (
    !s.ready ||
    s.stage === "intro" ||
    s.stage === "result" ||
    document.hidden
  )
    return;
  if (!s.demo) {
    const connected = gamepads();
    padList = connected.filter((p) => p.mapping === "standard");
    const blocked = connected.length > padList.length;
    if (blocked !== s.blocked) set({ blocked });
    const sig = padList.map((p) => p.index + " " + p.id).join("|");
    if (sig !== previous) {
      previous = sig;
      set({ pads: padList.map((p) => p.id) });
    }
    if (s.stage === "connect") {
      if (!padList.length) auto = true;
      if (
        auto &&
        padList.length === 1 &&
        identify(padList[0].id) &&
        t - entered > 700
      )
        start(padList[0]);
      else if (
        !padList.length &&
        t - entered > 5500 &&
        s.hint === "USB or Bluetooth"
      )
        set({
          hint: "USB or Bluetooth · Press any controller button to wake it.",
        });
      return;
    }
    const live = padList.find(
      (p) => p.index === pad?.index && p.id === pad?.id,
    );
    if (!live) {
      connect("Controller disconnected. Reconnect via USB or Bluetooth.");
      auto = padList.length === 0;
      return;
    }
    pad = live;
    Object.assign(raw, sample(live));
    if (!identify(live.id)) raw.keys[17] = 0;
  }
  process(t);
}
export function run() {
  let id = 0;
  const frame = () => {
    tick(now());
    id = requestAnimationFrame(frame);
  };
  function visibility(e: Event) {
    if (!document.hidden && e.type !== "pagehide") return;
    stop();
    if (["vibrate", "drift", "motion"].includes(state().stage)) retry();
  }
  function key(e: KeyboardEvent) {
    if (e.code === "Escape" && testing()) {
      exitTest();
      return;
    }
    if (
      e.code === "Space" &&
      state().demo &&
      testing() &&
      !e.repeat &&
      !["BUTTON", "SELECT"].includes((e.target as Element)?.tagName)
    ) {
      e.preventDefault();
      preview();
    }
  }
  window.addEventListener("keydown", key);
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("pagehide", visibility);
  frame();
  return () => {
    cancelAnimationFrame(id);
    stop();
    closeMotion();
    window.removeEventListener("keydown", key);
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("pagehide", visibility);
  };
}
export function report() {
  const summary = Object.fromEntries(
    [...new Set(steps.map((v) => v.group))].map((g) => [
      g,
      state().demo
        ? g === "Motion sensors" && state().layout === "xbox"
          ? "Unsupported"
          : "Not tested"
        : aggregate(
            steps
              .filter((v) => v.group === g)
              .map((v) => log[v.label]?.status ?? "Not tested"),
          ),
    ]),
  );
  return {
    device,
    layout: state().layout,
    unsupported: steps
      .filter((x) => log[x.label]?.status === "Unsupported")
      .map((x) => x.label),
    simulated: state().demo,
    summary,
    tests: state().demo ? {} : log,
    limits,
  };
}
export function download() {
  const a = document.createElement("a"),
    url = URL.createObjectURL(
      new Blob([JSON.stringify(report(), null, 2)], {
        type: "application/json",
      }),
    );
  a.href = url;
  a.download = state().demo ? "PadCheck-demo.json" : "PadCheck-report.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
