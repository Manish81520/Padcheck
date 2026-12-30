import { createState, zero, type Phase } from "./state";
import {
  Circle,
  Quality,
  drift,
  Trigger,
  Press,
  limits,
  aggregate,
  type Status,
} from "../domain/analyzers";
import { sample, gamepads } from "../hardware/GamepadManager";
import { createMotion } from "../hardware/HIDManager";
import { createHaptics, capable, effects } from "../hardware/HapticManager";
import { cue } from "../shared/cues";
import {
  identify,
  supportsExtra,
  usbCandidate,
  type Layout,
} from "../domain/layouts";
import { sequence, type Step, type Stage } from "../domain/sequence";
import { createSimulation } from "./simulation";
import {
  buildReport,
  type Details,
  type Measurement,
  type Metadata,
} from "../domain/report";
function sessionEngine(clock: () => number = () => performance.now()) {
  const store = createState();
  const { stop, play } = createHaptics();
  const { openMotion, closeMotion, motion } = createMotion();
  let meta: Metadata = {
    device: "",
    simulated: false,
    layout: "dualsense",
    startedAt: "",
    capabilities: null,
  };
  let quality = new Quality();
  let began = "";
  let connectedCount = 0;
  const date = () => new Date().toISOString();
  function record(status: Status, data?: Measurement) {
    log[steps[index].label] = {
      status,
      data,
      startedAt: began,
      endedAt: date(),
      quality: quality.snapshot(),
    };
  }
  function interrupt(reason: string) {
    if (wait || state().phase === "invalid") return;
    stop();
    closeMotion();
    quality.issue = reason;
    record("Inconclusive");
    raw.keys = zero();
    raw.axes = [0, 0, 0, 0];
    raw.tilt = [0, 0];
    set({
      phase: "invalid",
      title: "Measurement interrupted.",
      hint: reason + ". Retry or skip this test.",
      serial: state().serial + 1,
    });
  }
  const { state, set, raw, flash } = store;
  const simulation = createSimulation(store, clock);
  let steps = sequence("dualsense");
  let auto = true;
  function selectLayout(layout: Layout) {
    if (state().stage !== "connect") return;
    auto = false;
    set({ layout });
  }
  function exitTest() {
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

  let log: Record<string, Details> = {},
    pad: Gamepad | undefined,
    index = 0,
    entered = 0,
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
    vibes: Record<string, Status> = {};
  const now = clock;
  const testing = () => !["intro", "connect", "result"].includes(state().stage);
  function go(
    stage: Stage,
    title: string,
    hint = "",
    focus = -1,
    phase: Phase = "",
  ) {
    entered = now();
    simulation.reset();
    wait = 0;
    started = 0;
    raw.coverage = 0;
    raw.beat = 0;
    if (state().demo) {
      raw.keys = zero();
      raw.axes = [0, 0, 0, 0];
      raw.tilt = [0, 0];
    }
    set({
      stage,
      title,
      hint,
      focus,
      phase,
      serial: state().serial + 1,
      sub: 0,
    });
  }
  function connect(message = "USB or Bluetooth") {
    stop();
    closeMotion();
    pad = undefined;
    log = {};
    vibes = {};
    index = 0;
    steps = sequence(state().layout);
    meta = {
      device: "",
      simulated: false,
      layout: state().layout,
      startedAt: "",
      capabilities: null,
    };
    raw.effect = 0;
    raw.pulse = -10;
    auto = true;
    raw.keys = zero();
    raw.axes = [0, 0, 0, 0];
    raw.tilt = [0, 0];
    set({ demo: false, selected: -1 });
    go("connect", "Connect your controller.", message);
  }
  function start(p?: Gamepad) {
    if (
      p &&
      (!p.connected ||
        p.mapping !== "standard" ||
        !p.buttons?.length ||
        !p.axes)
    )
      return;
    stop();
    closeMotion();
    const layout = (p && identify(p.id)) || state().layout;
    steps = sequence(layout);
    raw.keys = zero();
    raw.axes = [0, 0, 0, 0];
    raw.tilt = [0, 0];
    pad = p;
    connectedCount = p ? (gamepads()?.length ?? 0) : 0;
    meta = {
      device: p?.id ?? "Demo simulation",
      layout,
      simulated: !p,
      startedAt: date(),
      capabilities: p
        ? {
            buttons: p.buttons.length,
            axes: p.axes.length,
            dualRumble: capable(p),
            extraButton: supportsExtra(p.id) && p.buttons.length > 17,
            motionEligible:
              "hid" in navigator && usbCandidate(p.id) && connectedCount === 1,
          }
        : null,
    };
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
  function choose(index: number) {
    const chosen = padList[index];
    if (!chosen) return;
    const current = gamepads()?.find(
      (p) => p.index === chosen.index && p.id === chosen.id,
    );
    if (
      current &&
      (!testing() || current.index !== pad?.index || current.id !== pad?.id)
    )
      start(current);
  }
  function supported(step: Step) {
    if (step.stage === "motion" && state().layout === "xbox") return false;
    if (!pad) return true;
    if (step.stage === "button")
      return (
        step.id < pad.buttons.length &&
        (step.id !== 17 || supportsExtra(pad.id))
      );
    if (["rotate", "drift"].includes(step.stage)) return pad.axes.length >= 4;
    if (step.stage === "trigger") return pad.buttons.length >= 8;
    if (step.stage === "vibrate") return capable(pad);
    if (step.stage === "motion")
      return "hid" in navigator && usbCandidate(pad.id) && connectedCount === 1;
    return true;
  }
  function enter() {
    quality = new Quality();
    began = date();
    raw.tilt = [0, 0];
    while (index < steps.length && !supported(steps[index])) {
      record("Unsupported");
      index++;
    }
    if (index === steps.length) {
      stop();
      closeMotion();
      meta.endedAt = date();
      const completion = report().completion;
      go(
        "result",
        completion === "Partial"
          ? "Partial report."
          : completion === "Simulation"
            ? "Demo complete."
            : "Testing complete.",
      );
      cue("finish");
      return;
    }
    const { stage, id, title } = steps[index],
      demo = state().demo;
    delete log[steps[index].label];
    press = new Press();
    if (demo) press.add(0);
    circle = new Circle();
    samples = [];
    moves = 0;
    if (stage === "trigger") {
      triggers = [new Trigger(), new Trigger()];
      if (id === -1)
        for (let i = 0; i < 2; i++) {
          const prior = log[steps[index - 2 + i].label]?.data;
          if (Array.isArray(prior))
            triggers[i].releases.push(...prior[0].releases);
        }
    }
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
  function retry() {
    if (!testing()) return;
    if (state().stage === "vibrate") delete vibes[effects[state().effect]];
    stop();
    closeMotion();
    enter();
  }
  function done(data?: Measurement, status: Status = "Passed") {
    if (wait) return;
    record(status, data);
    if (status === "Passed" || status === "Needs attention") {
      flash();
      cue("click", state().focus === 10 ? -0.45 : 0.32);
    }
    wait = now() + 320;
  }
  function skip() {
    if (!testing()) return;
    stop();
    closeMotion();
    if (!wait && state().phase !== "invalid") {
      if (state().stage === "vibrate" && Object.keys(vibes).length)
        finishFeedback("Skipped");
      else
        record(
          state().phase === "error" || state().phase === "ask"
            ? "Inconclusive"
            : "Skipped",
        );
    }
    index++;
    enter();
  }
  function tap(id: number) {
    if (testing() && !wait && state().phase !== "invalid") simulation.tap(id);
  }
  function preview() {
    tap(state().focus);
  }
  function setEffect(i: number) {
    if (
      !effects[i] ||
      state().stage !== "vibrate" ||
      !["", "again", "error"].includes(state().phase) ||
      wait
    )
      return;
    raw.effect = i;
    set({ effect: i, phase: "", title: "Hold your controller." });
  }
  async function vibrate() {
    if (
      state().stage !== "vibrate" ||
      !["", "again", "error"].includes(state().phase) ||
      wait
    )
      return;
    const { serial, effect, demo } = state();
    delete vibes[effects[effect]];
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
  function answer(yes: boolean) {
    if (state().demo || state().phase !== "ask") return;
    vibes[effects[state().effect]] = yes ? "Passed" : "Failed";
    set({
      phase: "again",
      title: yes ? "Vibration confirmed." : "No vibration felt.",
      hint: "Continue or try another pattern.",
    });
  }
  function finishVibration() {
    if (
      state().stage !== "vibrate" ||
      (!state().demo && state().phase !== "again")
    )
      return;
    finishFeedback("Not tested");
  }
  function finishFeedback(missing: "Skipped" | "Not tested") {
    const patterns = Object.fromEntries(
      effects.map((effect) => [effect, vibes[effect] ?? missing]),
    );
    done(
      patterns,
      state().demo ? "Not tested" : aggregate(Object.values(patterns)),
    );
  }
  async function enable() {
    if (
      state().stage !== "motion" ||
      state().phase !== "request" ||
      !pad ||
      connectedCount !== 1 ||
      !usbCandidate(pad.id)
    )
      return;
    const serial = state().serial;
    stepTime = 0;
    set({ phase: "opening", hint: "Waiting for USB motion data…" });
    const ok = await openMotion();
    if (state().serial !== serial) return;
    if (!ok) interrupt("No authorized USB sensor stream");
    else stepTime = now();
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
    if (s.phase === "invalid") return;
    let simulatedRotate: [number, number][] | undefined;
    if (s.demo) {
      const points = simulation.update(t, moves);
      if (s.stage === "rotate") simulatedRotate = points;
    } else if (
      s.stage !== "vibrate" &&
      (s.stage !== "motion" || s.phase === "moving") &&
      (s.stage !== "drift" || t - entered >= 1450)
    ) {
      if (!quality.observe(t)) {
        if (s.stage === "button" && !press.down) {
          press = new Press();
          quality = new Quality();
          quality.observe(t);
          press.add(raw.keys[i]);
          return;
        }
        interrupt(quality.issue!);
        return;
      }
    }
    if (s.stage === "button") {
      if (press.add(raw.keys[i])) done();
    } else if (s.stage === "rotate") {
      const k = (i - 10) * 2;
      if (simulatedRotate)
        for (const [x, y] of simulatedRotate) circle.add(x, y);
      if (circle.add(raw.axes[k], raw.axes[k + 1]))
        done({
          sectors: circle.sectors.size,
          peakRadiusBySector: circle.peaks,
        });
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
      const seconds = Math.ceil((limits.driftMs - t + started) / 1000);
      if (seconds <= 0) {
        if (!s.demo && samples.length < limits.minDriftSamples) {
          interrupt("Too few drift samples");
          return;
        }
        const source = s.demo
          ? Array.from({ length: limits.minDriftSamples }, () => [0, 0, 0, 0])
          : samples;
        const readings = [0, 2].map((k) =>
          drift(source.map((a) => a.slice(k, k + 2))),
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
        if (!s.demo && ids.some((k) => !triggers[k - 6].intermediate)) {
          interrupt(
            "No intermediate trigger values. Squeeze and release slowly",
          );
          return;
        }
        done(ids.map((k) => triggers[k - 6].result()));
      }
    } else if (s.stage === "motion") {
      if (!s.demo) {
        if (s.phase === "opening") {
          if (
            stepTime > 0 &&
            motion.last &&
            motion.packets >= 5 &&
            t - motion.time < 250 &&
            t - stepTime > 550
          ) {
            base = motion.angles.slice();
            stepTime = t;
            set({
              phase: "moving",
              title: motionPrompts[0],
              hint: "Move gently, then pause.",
            });
          } else if (stepTime > 0 && t - stepTime > 3000) {
            interrupt("No full USB input reports");
          }
          return;
        }
        if (s.phase !== "moving") return;
        if (t - motion.time > limits.maxGapMs) {
          interrupt("Motion stream stopped");
          return;
        }
        raw.tilt = motion.angles.map((v, k) => v - base[k]);
      }
      const [x, y] = raw.tilt;
      if (
        [x < -0.31, x > 0.31, y > 0.31, y < -0.31, Math.hypot(x, y) < 0.12][
          moves
        ] &&
        (!s.demo || simulation.active()) &&
        t - stepTime > 350
      ) {
        simulation.reset();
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
  function tick(t: number) {
    raw.beat *= 0.92;
    const s = state();
    if (s.stage === "intro" || s.stage === "result" || document.hidden) return;
    if (!s.demo) {
      const connected = gamepads();
      if (s.unavailable !== (connected === null))
        set({ unavailable: connected === null });
      connectedCount = connected?.length ?? 0;
      padList = (connected ?? []).filter(
        (p) => p.mapping === "standard" && p.buttons?.length > 0 && p.axes,
      );
      const blocked = connectedCount > padList.length;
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
      if (s.phase === "invalid") return;
      if (s.stage === "motion" && connectedCount !== 1) {
        interrupt("Multiple devices prevent motion pairing");
        return;
      }
      const input = sample(live);
      const caps = meta.capabilities!;
      if (
        !input ||
        live.buttons.length !== caps.buttons ||
        live.axes.length !== caps.axes ||
        !Number.isFinite(t)
      ) {
        interrupt("Invalid controller readings");
        return;
      }
      Object.assign(raw, input);
      if (!caps.extraButton) raw.keys[17] = 0;
    }
    process(t);
  }
  function run() {
    let id = 0;
    const frame = () => {
      tick(now());
      id = requestAnimationFrame(frame);
    };
    function visibility(e: Event) {
      if (!document.hidden && e.type !== "pagehide") return;
      stop();
      if (testing()) {
        if (state().demo) retry();
        else interrupt("Page hidden during testing");
      }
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
    function disconnect(e: GamepadEvent) {
      if (pad && pad.index === e.gamepad.index && testing())
        connect("Controller disconnected. Reconnect via USB or Bluetooth.");
    }
    window.addEventListener("gamepaddisconnected", disconnect);
    window.addEventListener("keydown", key);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", visibility);
    frame();
    return () => {
      window.removeEventListener("gamepaddisconnected", disconnect);
      cancelAnimationFrame(id);
      set({ serial: state().serial + 1 });
      stop();
      closeMotion();
      window.removeEventListener("keydown", key);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", visibility);
    };
  }
  function report() {
    return buildReport(steps, log, meta);
  }

  return {
    ...store,
    run,
    connect,
    start,
    choose,
    exitTest,
    selectLayout,
    tick,
    skip,
    retry,
    answer,
    vibrate,
    setEffect,
    enable,
    finishVibration,
    tap,
    preview,
    report,
  };
}
export { sessionEngine };
