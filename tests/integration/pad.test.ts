import { test, expect, vi } from "vitest";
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
  const { start, tick } = await import("../../src/app/session");
  const { state, set } = await import("../../src/app/session");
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
    await import("../../src/app/session");
  const { state } = await import("../../src/app/session");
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
  const { start, tick, report } = await import("../../src/app/session");
  const { state } = await import("../../src/app/session");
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
