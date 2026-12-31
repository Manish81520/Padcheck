import { describe, expect, it } from "vitest";
import { createSimulation } from "../../src/app/simulation";
import { createState } from "../../src/app/state";
import { Circle } from "../../src/domain/analyzers";

describe("demo simulation", () => {
  it("samples D-pad down and release even when the first frame is late", () => {
    const store = createState();
    store.set({ demo: true, stage: "button", focus: 12 });
    const sim = createSimulation(store, () => 0);
    sim.tap(12);
    sim.update(800, 0);
    expect(store.raw.keys[12]).toBe(1);
    sim.update(816, 0);
    expect(store.raw.keys[12]).toBe(0);
    sim.tap(12);
    sim.reset();
    sim.update(900, 0);
    expect(store.raw.keys[12]).toBe(0);
  });

  it("returns enough rotate points for a full stick circle", () => {
    const store = createState();
    store.set({
      demo: true,
      stage: "rotate",
      focus: 10,
    });
    let clock = 0;
    const simulation = createSimulation(store, () => clock);
    simulation.tap(0);
    clock = 1700;
    const points = simulation.update(clock, 0) ?? [];
    const circle = new Circle();
    for (const [x, y] of points) circle.add(x, y);
    expect(points).toHaveLength(24);
    expect(circle.sectors.size).toBe(24);
  });
});
