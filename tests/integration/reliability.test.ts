import { describe, expect, it, vi, afterEach } from "vitest";
import { sessionEngine } from "../../src/app/engine";
import { capable } from "../../src/hardware/HapticManager";
import { createMotion } from "../../src/hardware/HIDManager";
import { aggregate } from "../../src/domain/analyzers";
function fixture() {
  let time = 1000;
  const pad = {
    id: "DualSense (054c-0ce6)",
    connected: true,
    index: 1,
    mapping: "standard",
    buttons: Array.from({ length: 18 }, () => ({ value: 0, pressed: false })),
    axes: [0, 0, 0, 0],
  };
  vi.stubGlobal("navigator", { getGamepads: () => [pad] });
  vi.stubGlobal("document", { hidden: false });
  const session = sessionEngine(() => time);
  session.connect();
  session.start(pad as unknown as Gamepad);
  return { session, pad, frame: (ms = 17) => session.tick((time += ms)) };
}
afterEach(() => vi.unstubAllGlobals());
describe("measurement evidence", () => {
  it("never promotes unsupported or incomplete groups", () => {
    expect(aggregate(["Passed", "Unsupported"])).toBe("Partial");
    expect(aggregate(["Not tested", "Passed"])).toBe("Partial");
    expect(aggregate(["Inconclusive"])).toBe("Inconclusive");
  });
  it.each([NaN, Infinity, -1.2, 1.1])(
    "rejects invalid axes %s and clears evidence on retry",
    (v) => {
      const { session, pad, frame } = fixture();
      pad.axes[0] = v;
      frame();
      expect(session.report().tests.Cross.status).toBe("Inconclusive");
      session.retry();
      expect(session.report().tests.Cross).toBeUndefined();
      expect(session.report().capabilities?.buttons).toBe(18);
    },
  );
  it("invalidates gaps during drift even when total duration exceeds ten seconds", () => {
    const { session, frame } = fixture();
    for (let i = 0; i < 18; i++) session.skip();
    frame(1500);
    frame(10050);
    expect(session.report().tests["Resting position"].status).toBe(
      "Inconclusive",
    );
    session.retry();
    frame(1500);
    for (let i = 0; i < 50; i++) frame(200);
    expect(session.report().tests["Resting position"].quality.issue).toMatch(
      /few/,
    );
    session.skip();
    expect(session.report().summary["Stick drift"]).toBe("Inconclusive");
  });
  it("completes demo drift without relying on headless frame counts", () => {
    const { session, frame } = fixture();
    session.start();
    for (let i = 0; i < 18; i++) session.skip();
    frame(1500);
    frame(10050);
    frame(321);
    expect(session.state().stage).toBe("trigger");
    expect(session.report().tests).toEqual({});
  });
  it("isolates engines, resets device metadata and keeps demos evidence-free", () => {
    const { session, frame, pad } = fixture();
    frame();
    pad.buttons[0].value = 1;
    frame();
    pad.buttons[0].value = 0;
    frame();
    expect(session.report().tests.Cross.status).toBe("Passed");
    const other = sessionEngine();
    other.start();
    expect(other.report()).toMatchObject({
      version: 1,
      simulated: true,
      capabilities: null,
      tests: {},
    });
    session.connect();
    expect(session.report().tests).toEqual({});
    expect(session.report().device).toBe("");
  });
});
it("empty or trigger-only effects do not support dual rumble", () => {
  for (const effects of [[], ["trigger-rumble"]])
    expect(
      capable({
        vibrationActuator: { reset: vi.fn(), playEffect: vi.fn(), effects },
      } as unknown as Gamepad),
    ).toBe(false);
});
it("a late HID chooser cannot close a newer handle or attach stale listeners", async () => {
  const device = {
    vendorId: 0x054c,
    productId: 0xce6,
    open: vi.fn(),
    close: vi.fn(async () => {}),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
  let resolve!: (devices: unknown[]) => void;
  const requestDevice = vi
    .fn()
    .mockImplementationOnce(() => new Promise((r) => (resolve = r)))
    .mockResolvedValue([device]);
  vi.stubGlobal("navigator", { hid: { requestDevice } });
  const reader = createMotion(),
    first = reader.openMotion();
  reader.closeMotion();
  expect(await reader.openMotion()).toBe(true);
  resolve([device]);
  expect(await first).toBe(false);
  expect(device.open).toHaveBeenCalledTimes(1);
  expect(device.close).not.toHaveBeenCalled();
  reader.closeMotion();
  expect(device.removeEventListener).toHaveBeenCalledTimes(1);
});
it("stale rumble completions cannot prompt for a different controller", async () => {
  const { session, pad } = fixture();
  let resolve!: (v: string) => void;
  const playEffect = vi.fn(() => new Promise<string>((r) => (resolve = r)));
  Object.assign(pad, {
    vibrationActuator: { playEffect, reset: vi.fn(), effects: ["dual-rumble"] },
  });
  session.start(pad as unknown as Gamepad);
  for (let i = 0; i < 22; i++) session.skip();
  const pending = session.vibrate();
  await vi.waitFor(() => expect(playEffect).toHaveBeenCalledOnce());
  session.start();
  resolve("complete");
  await pending;
  expect(session.state()).toMatchObject({
    stage: "button",
    demo: true,
    phase: "",
  });
});

it("requires analog evidence and clears a failed measurement on retry", () => {
  const { session, pad, frame } = fixture();
  for (let i = 0; i < 19; i++) session.skip();
  const sweep = (values: number[]) =>
    values.forEach((value) => {
      pad.buttons[6].value = value;
      frame();
    });
  sweep([0, 1, 0]);
  expect(session.report().tests.L2.status).toBe("Inconclusive");
  session.retry();
  sweep([0, 0.4, 1, 0.6, 0]);
  expect(session.report().tests.L2.status).toBe("Passed");
  expect(session.report().tests.L2.quality.samples).toBe(5);
});
it("rejects a different HID product before opening", async () => {
  const open = vi.fn();
  vi.stubGlobal("navigator", {
    hid: {
      requestDevice: async () => [
        { vendorId: 0x054c, productId: 0x09cc, open },
      ],
    },
  });
  expect(await createMotion().openMotion()).toBe(false);
  expect(open).not.toHaveBeenCalled();
});
it("reconnecting at the same index starts a clean run", () => {
  const { session, pad, frame } = fixture();
  frame();
  pad.buttons[0].value = 1;
  frame();
  pad.buttons[0].value = 0;
  frame();
  pad.connected = false;
  frame();
  expect(session.state().stage).toBe("connect");
  pad.connected = true;
  frame(800);
  expect(session.state().focus).toBe(0);
  expect(session.report().tests).toEqual({});
});
