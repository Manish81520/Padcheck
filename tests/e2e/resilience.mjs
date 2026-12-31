import assert from "node:assert/strict";
import { runBrowser } from "./launch.mjs";
await runBrowser(async (browser, url) => {
  const page = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 320, height: 480 },
  });
  page.setDefaultTimeout(12000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "getGamepads", {
      value: undefined,
      configurable: true,
    }),
  );
  const model = "**/dualsense.glb";
  await page.route(model, (route) => route.abort());
  const unexpected = [];
  page.on("pageerror", (e) => {
    if (!e.message.includes("Could not load /models/dualsense.glb"))
      unexpected.push(e.message);
  });
  await page.goto(url);
  await page.getByText(/3D model unavailable/).waitFor();
  await page.getByRole("alert").waitFor();
  await button("Try demo mode").click();
  const checkSpacing = async () =>
    assert.ok(
      await page.locator(".flatpad button").evaluateAll((buttons) => {
        const rects = buttons.map((b) => b.getBoundingClientRect());
        return rects.every((a, i) =>
          rects.every(
            (b, j) =>
              i === j ||
              Math.min(a.right, b.right) - Math.max(a.left, b.left) < 4 ||
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) < 4,
          ),
        );
      }),
    );
  await checkSpacing();
  await button("Cross").click();
  await page
    .getByRole("heading", { name: "Press Circle", exact: true })
    .waitFor();
  await page.screenshot({ path: "tests/shots/flat.png", fullPage: true });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.unroute(model);
  await button("Retry 3D").click();
  await page
    .locator(".display-status, .loading-scene")
    .waitFor({ state: "detached" });
  await page
    .locator("canvas")
    .evaluate((canvas) =>
      canvas
        .getContext("webgl2")
        .getExtension("WEBGL_lose_context")
        .loseContext(),
    );
  await page.getByText(/Graphics connection lost/).waitFor();
  await page
    .getByRole("heading", { name: "Press Circle", exact: true })
    .waitFor();
  await page.keyboard.press("Space");
  await page.getByText("Press Triangle", { exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await button("Xbox").click();
  await button("Try demo mode").click();
  await checkSpacing();
  await button("A").click();
  await page.getByText("Press B", { exact: true }).waitFor();
  await page.addInitScript(() =>
    Object.defineProperty(window, "WebGL2RenderingContext", {
      value: undefined,
    }),
  );
  await page.reload();
  await page.getByText(/WebGL 2 unavailable/).waitFor();
  // Browser fixtures exercise the real polling path with rendering disabled.
  await page.evaluate(() => {
    window.pads = ["DualSense (054c-0ce6)", "Xbox Series (045e-0b13)"].map(
      (id, index) => ({
        id,
        index,
        connected: true,
        mapping: "standard",
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 18 }, () => ({
          value: 0,
          pressed: false,
        })),
      }),
    );
    Object.defineProperty(navigator, "getGamepads", {
      value: () => window.pads,
    });
  });
  await page.getByLabel("Choose controller").selectOption("0");
  await page.getByRole("heading", { name: "Press Cross to begin" }).waitFor();
  await page.getByLabel("Switch controller").selectOption("1");
  await page.getByRole("heading", { name: "Press A to begin" }).waitFor();
  const sample = async (value) =>
    page.evaluate(async (v) => {
      await new Promise(requestAnimationFrame);
      window.pads[1].buttons[0].value = v;
      await new Promise(requestAnimationFrame);
    }, value);
  await sample(0);
  await sample(1);
  await sample(0);
  await page.getByRole("heading", { name: "Press B" }).waitFor();
  await page.evaluate(() => window.pads.pop());
  await page
    .getByRole("heading", { name: "Connect your controller." })
    .waitFor();
  assert.deepEqual(unexpected, []);
  console.log(
    "PASS blocked model, unsupported input, narrow screen, retry, context loss, keyboard, both fallback layouts, no WebGL, fixture switching and disconnect",
  );
});
