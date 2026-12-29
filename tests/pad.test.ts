import { test, expect, vi } from "vitest";
import {
  Circle,
  drift,
  Trigger,
  Press,
  limits,
  aggregate,
} from "../src/diagnostics/analyzers";
import { readUSB } from "../src/hardware/HIDManager";
import { capable, patterns } from "../src/hardware/HapticManager";
import { readFileSync } from "node:fs";
test("GLB includes every pivot and separate button", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const { names } = await import("../src/store/session");
  const buf = readFileSync("public/models/dualsense.glb");
  const scene = JSON.parse(
    buf.subarray(20, 20 + buf.readUInt32LE(12)).toString(),
  );
  const nodes = scene.nodes.map((n: any) => n.name);
  expect(nodes).toEqual(
    expect.arrayContaining([
      "Controller_Root",
      "LED_Left",
      "LED_Right",
      ...names,
    ]),
  );
  expect(scene.images.length).toBeGreaterThanOrEqual(2);
});
test("no repeated held inputs", () => {
  const b = new Press();
  expect([1, 1, 0, 1, 1, 0, 0].map((v) => b.add(v))).toEqual([
    false,
    false,
    false,
    false,
    false,
    true,
    false,
  ]);
});
test("coverage excludes small circles and repeated angles", () => {
  const c = new Circle();
  for (let t = 0; t < 8; t += 0.02) c.add(0.1 * Math.cos(t), 0.1 * Math.sin(t));
  expect(c.mask).toBe(0);
  for (let t = 0; t < 8; t += 0.02) c.add(Math.cos(t), Math.sin(t));
  expect(c.sectors.size).toBe(24);
});
test("drift preserves small samples and flags noise", () => {
  const d = drift([
    [0.001, 0],
    [0.003, 0],
  ]);
  expect(d.centerOffset).toBeCloseTo(0.002);
  expect(d.axisNoise[0]).toBeCloseTo(0.001);
  expect(d.attention).toBe(false);
  expect(
    drift([
      [0.05, 0],
      [-0.05, 0],
    ]).attention,
  ).toBe(true);
  expect(
    drift(
      [
        [0.001, 0],
        [0.003, 0],
      ],
      { ...limits, peak: 0.002 },
    ).attention,
  ).toBe(true);
});
test("trigger release consistency needs multiple cycles", () => {
  const t = new Trigger();
  for (const v of [0, 0.5, 1, 0.6, 0.02]) t.add(v);
  expect(t.result().releaseDeviation).toBeNull();
  t.add(0.98);
  t.add(0);
  expect(t.result().releaseDeviation).toBeCloseTo(0.01);
});
test("reject unknown and short input reports", () => {
  expect(readUSB(49, new DataView(new ArrayBuffer(77)))).toBeUndefined();
  expect(readUSB(1, new DataView(new ArrayBuffer(8)))).toBeUndefined();
  const d = new DataView(new ArrayBuffer(63));
  d.setInt16(21, -321, true);
  d.setUint8(52, 21);
  expect(readUSB(1, d)).toMatchObject({
    accel: [-321, 0, 0],
    batteryLevelCode: 5,
  });
});
test("no vibration claims for unsupported hardware", () => {
  expect(capable()).toBe(false);
  expect(patterns).toHaveLength(6);
  expect(aggregate(["Passed", "Skipped"])).toBe("Skipped");
  expect(aggregate(["Unsupported"])).toBe("Unsupported");
  expect(aggregate(["Passed", "Failed"])).toBe("Failed");
});
test("wrong presses never advance and disconnect resets the session", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("document", { hidden: false });
  const p = {
    id: "Test",
    index: 0,
    mapping: "standard",
    connected: true,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 16 }, () => ({ value: 0, pressed: false })),
  } as unknown as Gamepad;
  let devices = [p];
  vi.stubGlobal("navigator", { getGamepads: () => devices });
  const { start, tick } = await import("../src/store/director");
  const { state, set } = await import("../src/store/session");
  set({ ready: true });
  start(p);
  const t = performance.now();
  tick(t);
  Object.assign(p.buttons[1], { value: 1 });
  tick(t + 10);
  Object.assign(p.buttons[1], { value: 0 });
  tick(t + 20);
  tick(t + 400);
  expect(state().focus).toBe(0);
  Object.assign(p.buttons[0], { value: 1 });
  tick(t + 510);
  Object.assign(p.buttons[0], { value: 0 });
  tick(t + 520);
  tick(t + 990);
  expect(state().focus).toBe(1);
  devices = [];
  tick(t + 1200);
  expect(state().stage).toBe("connect");
});
test("demo can finish every stage without reporting physical passes", async () => {
  let t = 1000;
  vi.spyOn(performance, "now").mockImplementation(() => t);
  const { start, tick, preview, finishVibration, report } =
    await import("../src/store/director");
  const { state } = await import("../src/store/session");
  start();
  for (let n = 0; n < 80 && state().stage !== "result"; n++) {
    tick(t);
    if (state().stage === "vibrate") finishVibration();
    else preview();
    for (let k = 0; k < 51; k++) {
      t += 40;
      tick(t);
    }
  }
  expect(state().stage).toBe("result");
  expect(Object.values(report().summary).every((s) => s === "Not tested")).toBe(
    true,
  );
  expect(report().tests).toEqual({});
});
test("standard input path measures raw drift and never passes unavailable features", async () => {
  let t = 100;
  vi.spyOn(performance, "now").mockImplementation(() => t);
  const p = {
    id: "Test pad",
    index: 0,
    mapping: "standard",
    connected: true,
    axes: [0.002, 0, 0, 0],
    buttons: Array.from({ length: 16 }, () => ({ value: 0, pressed: false })),
  };
  vi.stubGlobal("navigator", { getGamepads: () => [p] });
  const { start, tick, report } = await import("../src/store/director");
  const { state } = await import("../src/store/session");
  start(p as unknown as Gamepad);
  const f = (dt = 20) => tick((t += dt));
  for (let pass = 0; pass < 16; pass++) {
    f();
    const k = state().focus;
    if (state().stage !== "button") break;
    p.buttons[k].value = 1;
    f();
    p.buttons[k].value = 0;
    f();
    f(400);
  }
  for (let k = 0; k <= 2; k += 2) {
    expect(state().stage).toBe("rotate");
    for (let a = 0; a < 6.28; a += 0.12) {
      p.axes[k] = Math.cos(a);
      p.axes[k + 1] = Math.sin(a);
      f(10);
    }
    p.axes = [0.002, 0, 0, 0];
    f(400);
  }
  expect(state().stage).toBe("drift");
  for (let i = 0; i < 600; i++) f();
  expect(state().stage).toBe("trigger");
  for (const group of [[6], [7], [6, 7]]) {
    for (const value of [0, 0.23, 0.68, 1, 0.62, 0.12, 0]) {
      for (const k of group) p.buttons[k].value = value;
      f();
    }
    f(400);
  }
  expect(state().stage).toBe("result");
  expect(report().summary).toMatchObject({
    "Analog sticks": "Passed",
    "Stick drift": "Passed",
    "Trigger range": "Passed",
    Vibration: "Unsupported",
    "Motion sensors": "Unsupported",
  });
  expect(report().tests["Resting position"].data).toMatchObject({
    left: { meanRadius: expect.closeTo(0.002, 5) },
  });
  expect(report().tests.Home.status).toBe("Unsupported");
});
