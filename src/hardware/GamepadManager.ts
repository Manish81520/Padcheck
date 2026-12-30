import { axis, pressure } from "../domain/analyzers";
export function gamepads() {
  try {
    if (typeof navigator.getGamepads !== "function") return null;
    return Array.from(navigator.getGamepads()).filter(
      (p): p is Gamepad => !!p && p.connected,
    );
  } catch {
    return null;
  }
}
export function sample(p: Gamepad) {
  const keys: number[] = [],
    axes: number[] = [];
  for (let i = 0; i < Math.min(18, p.buttons.length); i++) {
    const b = p.buttons[i];
    if (!b || !pressure(b.value)) return null;
    keys.push(
      i === 6 || i === 7 ? b.value : b.value || Number(b.pressed === true),
    );
  }
  for (let i = 0; i < Math.min(p.axes.length, 4); i++) {
    if (!axis(p.axes[i])) return null;
    axes.push(p.axes[i]);
  }
  return { keys, axes };
}
