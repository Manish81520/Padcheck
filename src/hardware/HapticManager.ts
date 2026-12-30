export const effects = [
  "Heartbeat",
  "Gentle rainfall",
  "Engine rumble",
  "Thunder",
  "Short impact",
  "Alternating",
];
type Beat = [number, number, number, number];
const series = (n: number, fn: (i: number) => Beat) =>
  Array.from({ length: n }, (_, i) => fn(i));
export const patterns: Beat[][] = [
  [
    [0, 135, 0.72, 0.2],
    [240, 95, 0.42, 0.16],
    [843, 135, 0.72, 0.2],
    [1083, 95, 0.42, 0.16],
  ],
  series(14, (i) => [i * 99, 48, 0.03, 0.11 + (i % 4) * 0.06]),
  series(9, (i) => [i * 160, 146, 0.18 + 0.07 * i, 0.075]),
  [
    [0, 240, 0.94, 0.78],
    [270, 420, 0.62, 0.28],
    [710, 370, 0.34, 0.11],
    [1100, 260, 0.21, 0.06],
  ],
  [[0, 102, 0.86, 0.86]],
  series(8, (i) => [i * 175, 155, i % 2 ? 0.56 : 0, i % 2 ? 0 : 0.6]),
];
export function capable(p?: Gamepad) {
  const a = p?.vibrationActuator as
    (GamepadHapticActuator & { effects?: string[] }) | undefined;
  return (
    !!a &&
    typeof a.playEffect === "function" &&
    typeof a.reset === "function" &&
    (a.effects === undefined ||
      (Array.isArray(a.effects) && a.effects.includes("dual-rumble")))
  );
}
export function createHaptics() {
  let token = 0,
    active: GamepadHapticActuator | undefined;
  function stop() {
    token++;
    if (active) {
      try {
        active.reset()?.catch(() => {});
      } catch {
        /* A disconnected actuator may reject reset synchronously. */
      }
      active = undefined;
    }
  }
  async function play(
    p: Gamepad | undefined,
    effect: number,
    demo: boolean,
    beat: (n: number) => void,
  ) {
    stop();
    if (!patterns[effect]) return false;
    const id = token,
      origin = performance.now();
    if (!demo) {
      if (!capable(p)) return false;
      active = p!.vibrationActuator;
    }
    for (const [time, duration, strongMagnitude, weakMagnitude] of patterns[
      effect
    ]) {
      await new Promise((r) =>
        setTimeout(r, Math.max(0, time + origin - performance.now())),
      );
      if (id !== token || document.hidden) return false;
      beat(Math.max(strongMagnitude, weakMagnitude));
      try {
        if (active) {
          const result = await active.playEffect("dual-rumble", {
            duration,
            strongMagnitude,
            weakMagnitude,
          });
          if (result !== "complete") return false;
        } else await new Promise((r) => setTimeout(r, duration));
      } catch {
        return false;
      }
    }
    return id === token;
  }
  return { play, stop };
}
