export type Layout = "dualsense" | "xbox";
const sticks = ["Stick_Left_Pivot", "Stick_Right_Pivot"];
const arrows = ["Up", "Down", "Left", "Right"];
function profile(
  title: string,
  faces: string[],
  shoulders: string[],
  center: string[],
  extra: [string, string],
  lights: string[],
  symbols = faces,
) {
  const labels = [
    ...faces,
    ...shoulders,
    ...center,
    "L3",
    "R3",
    ...arrows,
    ...extra,
  ];
  const prompts = [
    symbols[0] + " to begin",
    ...symbols.slice(1),
    ...shoulders,
    ...center,
    "the left stick",
    "the right stick",
    "↑",
    "↓",
    "←",
    "→",
    labels[16],
    labels[17] === "Touchpad" ? "the touchpad" : labels[17],
  ];
  const names = [
    ...faces.map((n) => "Button_" + n),
    ...shoulders.map((n, i) => (i < 2 ? "Bumper_" : "Trigger_") + n),
    ...center.map((n) => "Button_" + n),
    ...sticks,
    ...arrows.map((d) => "DPad_" + d),
    "Button_" + labels[16],
    labels[17] === "Touchpad" ? "Touchpad" : "Button_" + labels[17],
  ];
  return { title, labels, prompts, names, lights };
}
export const layouts = {
  dualsense: profile(
    "PS5 DualSense",
    ["Cross", "Circle", "Square", "Triangle"],
    ["L1", "R1", "L2", "R2"],
    ["Create", "Options"],
    ["Home", "Touchpad"],
    ["LED_Left", "LED_Right"],
    ["×", "○", "□", "△"],
  ),
  xbox: profile(
    "Xbox",
    ["A", "B", "X", "Y"],
    ["LB", "RB", "LT", "RT"],
    ["View", "Menu"],
    ["Xbox", "Share"],
    ["Nexus_light"],
  ),
};
export function identify(id: string): Layout | undefined {
  if (/dualshock|playstation 4|054c.*(?:05c4|09cc)/i.test(id)) return;
  if (/dual\s?sense|playstation\s*5|\bps5\b|054c.*(?:0ce6|0df2)/i.test(id))
    return "dualsense";
  if (
    /\bx[ -]?box\b|\bxinput\b|045e.*(?:028e|02d1|02dd|02e0|02ea|02fd|0b00|0b05|0b12|0b13|0b20|0b22)/i.test(
      id,
    )
  )
    return "xbox";
}

export function supportsExtra(id: string) {
  return (
    identify(id) === "dualsense" ||
    /045e.*(?:0b12|0b13)|xbox.*series|model 1914/i.test(id)
  );
}
export function usbCandidate(id: string) {
  return identify(id) === "dualsense" && !/0df2|edge|bluetooth/i.test(id);
}
