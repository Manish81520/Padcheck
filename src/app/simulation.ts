import type { SessionState } from "./state";
export function createSimulation(
  { state, raw }: SessionState,
  now: () => number,
) {
  let simulate = -1;
  let rotateAngle = 0;
  const taps = new Map<number, { end: number; sampled: boolean }>();
  function reset() {
    simulate = -1;
    rotateAngle = 0;
    taps.clear();
  }
  function tap(id: number) {
    if (!state().demo) return;
    if (state().stage === "button")
      taps.set(id, { end: now() + 240, sampled: false });
    else if (simulate < 0) simulate = now();
  }

  function update(t: number, moves: number) {
    const s = state(),
      i = s.focus;
    // A slow software-rendered frame can outlast an entire demo tap.
    for (const [k, tap] of taps) {
      const down = !tap.sampled || t < tap.end;
      raw.keys[k] = Number(down);
      tap.sampled = true;
      if (!down) taps.delete(k);
    }
    if (simulate < 0) return;
    const u = Math.min(1, (t - simulate) / 1700),
      angle = u * Math.PI * 2,
      points: [number, number][] = [];
    if (s.stage === "rotate") {
      const step = (Math.PI * 2) / 24;
      let center = step * (Math.floor(rotateAngle / step) + 0.5);
      while (center <= angle) {
        const a = center;
        points.push([Math.cos(a), Math.sin(a)]);
        center += step;
      }
      rotateAngle = angle;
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
    return points;
  }
  return { reset, tap, update, active: () => simulate >= 0 };
}
