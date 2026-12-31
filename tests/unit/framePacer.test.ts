import { afterEach, expect, it, vi } from "vitest";
import { FramePacer } from "../../src/rendering/framePacer";
import { QualityBudget } from "../../src/rendering/quality";

afterEach(() => vi.unstubAllGlobals());

function fixture() {
  let time = 0;
  const pending = new Map<number, FrameRequestCallback>();
  let serial = 0;
  vi.stubGlobal("document", { hidden: false });
  vi.stubGlobal("performance", { now: () => time });
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    pending.set(++serial, cb);
    return serial;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => pending.delete(id));
  const draw = vi.fn();
  const pacer = new FramePacer(draw);
  function tick(ms: number) {
    time += ms;
    const queue = Array.from(pending.values());
    pending.clear();
    queue.forEach((fn) => fn(time));
  }
  return { draw, pacer, tick, pending };
}

it.each([60, 90, 120, 144])(
  "paces the idle scene at 30 FPS on a %i Hz screen without lowering quality",
  (hz) => {
    const { pacer, tick, draw } = fixture();
    const budget = new QualityBudget();
    let last = 0,
      frames = 0;
    for (let i = 0; i < hz * 5; i++) {
      // An invalidation requests drawing on the following refresh.
      const render = i === 0 || draw.mock.calls.length > 0;
      draw.mockClear();
      if (render) {
        budget.sample((i - last) / hz, !pacer.next(true, false));
        last = i;
      }
      tick(1000 / hz);
      if (render) frames++;
    }
    expect(frames).toBeGreaterThanOrEqual(149);
    expect(frames).toBeLessThanOrEqual(151);
    expect(budget.level).toBe(2);
  },
);

it("wakes without waiting for an idle tick and keeps active playback continuous", () => {
  const { pacer, draw, pending, tick } = fixture();
  pacer.next(true, false);
  expect(pending.size).toBe(1);
  pacer.wake();
  expect(draw).toHaveBeenCalledOnce();
  expect(pending.size).toBe(0);
  expect(pacer.next(true, false)).toBe(false);
  tick(16);
  expect(pacer.next(true, false)).toBe(true);
  tick(1300);
  expect(pacer.next(false, false)).toBe(true);
  expect(pacer.next(true, false)).toBe(false);
  expect(pending.size).toBe(1);
  pacer.stop();
  expect(pending.size).toBe(0);
});

it("rests when hidden, offscreen or motion is reduced and wakes for diagnostics", () => {
  const { pacer, draw, pending } = fixture();
  pacer.next(true, true);
  expect(pending.size).toBe(0);
  pacer.visible = false;
  pacer.next(true, false);
  expect(pending.size).toBe(0);
  Object.assign(document, { hidden: true });
  pacer.next(false, false);
  expect(draw).not.toHaveBeenCalled();
  Object.assign(document, { hidden: false });
  pacer.visible = true;
  pacer.wake();
  expect(pacer.next(false, true)).toBe(false);
  expect(pacer.next(false, true)).toBe(true);
  expect(draw).toHaveBeenCalledTimes(3);
});
