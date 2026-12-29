export function gamepads() {
  try {
    return Array.from(navigator.getGamepads?.() || []).filter(
      (p): p is Gamepad => !!p && p.connected,
    );
  } catch {
    return [];
  }
}
export function sample(p: Gamepad) {
  return {
    keys: p.buttons
      .slice(0, 18)
      .map((b, i) =>
        i === 6 || i === 7 ? b.value : b.value || Number(b.pressed),
      ),
    axes: Array.from(p.axes),
  };
}
