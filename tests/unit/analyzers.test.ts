import { test, expect, vi } from "vitest";
import {
  Circle,
  drift,
  Trigger,
  Press,
  limits,
  aggregate,
} from "../../src/domain/analyzers";
import { readUSB } from "../../src/hardware/HIDManager";
import { capable, patterns } from "../../src/hardware/HapticManager";
import { readFileSync } from "node:fs";
test("GLB includes every pivot and separate button", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const { layouts } = await import("../../src/domain/layouts");
  const names = layouts.dualsense.names;
  const buf = readFileSync("public/models/dualsense.glb");
  const scene = JSON.parse(
    buf.subarray(20, 20 + buf.readUInt32LE(12)).toString(),
  );
  const nodes = scene.nodes.map((n: { name: string }) => n.name);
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
  expect(aggregate(["Passed", "Skipped"])).toBe("Partial");
  expect(aggregate(["Unsupported"])).toBe("Unsupported");
  expect(aggregate(["Passed", "Failed"])).toBe("Failed");
});
