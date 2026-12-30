import { describe, expect, it } from "vitest";
import { createSimulation } from "../../src/app/simulation";
import { createState } from "../../src/app/state";
import { Circle } from "../../src/domain/analyzers";

describe("demo simulation", () => {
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
