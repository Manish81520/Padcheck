import { layouts, type Layout } from "./layouts";
export type Stage =
  | "intro"
  | "connect"
  | "button"
  | "rotate"
  | "drift"
  | "trigger"
  | "vibrate"
  | "motion"
  | "result";

const order = [0, 1, 3, 2, 12, 15, 13, 14, 4, 5, 10, 11, 9, 8, 16, 17];
export type Step = {
  stage: Stage;
  id: number;
  label: string;
  group: string;
  title: string;
};
export function sequence(layout: Layout) {
  const { labels, prompts } = layouts[layout];
  const steps: Step[] = order.map((id) => ({
    stage: "button",
    id,
    label: labels[id],
    group: "Buttons",
    title: "Press " + prompts[id],
  }));
  for (const [i, which] of ["left", "right"].entries())
    steps.push({
      stage: "rotate",
      id: 10 + i,
      label: which + " stick",
      group: "Analog sticks",
      title: "Rotate the " + which + " stick slowly.",
    });
  steps.push({
    stage: "drift",
    id: -1,
    label: "Resting position",
    group: "Stick drift",
    title: "Release both sticks.",
  });
  for (const [i, label] of [labels[6], labels[7], "Both"].entries())
    steps.push({
      stage: "trigger",
      id: i === 2 ? -1 : 6 + i,
      label,
      group: "Trigger range",
      title:
        i === 2
          ? "Press both triggers together."
          : "Slowly squeeze " + label + ".",
    });
  steps.push(
    {
      stage: "vibrate",
      id: -1,
      label: "Feedback",
      group: "Vibration",
      title: "Hold your controller.",
    },
    {
      stage: "motion",
      id: -1,
      label: "Tilt",
      group: "Motion sensors",
      title: "Tilt your controller.",
    },
  );
  return steps;
}
