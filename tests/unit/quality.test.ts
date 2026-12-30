import { it, expect } from "vitest";
import { QualityBudget } from "../../src/rendering/quality";
it("lowers rendering cost on sustained slow frames, ignores hidden tabs and recovers gradually", () => {
  const budget = new QualityBudget();
  const run = (n: number, fps: number, hidden = false) => {
    for (let i = 0; i < n; i++) budget.sample(1 / fps, hidden);
    return budget.level;
  };
  expect(run(60, 20, true)).toBe(2);
  expect(run(38, 30)).toBe(1);
  expect(run(50, 30)).toBe(0);
  expect(run(300, 60)).toBe(0);
  expect(run(260, 60)).toBe(1);
  expect(run(500, 60)).toBe(2);
});
