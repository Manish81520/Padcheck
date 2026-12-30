import { runBrowser } from "./launch.mjs";
await runBrowser(async (browser, url) => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 2,
  });
  page.on("pageerror", (e) => console.error(e.message));
  await page.addInitScript(() => {
    const frames = [];
    let draws = 0;
    const gl = WebGL2RenderingContext.prototype;
    for (const key of [
      "drawElements",
      "drawArrays",
      "drawElementsInstanced",
      "drawArraysInstanced",
    ]) {
      const draw = gl[key];
      gl[key] = function (...args) {
        draws++;
        return draw.apply(this, args);
      };
    }
    function frame(t) {
      frames.push([t, draws]);
      draws = 0;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    window.metrics = () => {
      const f = frames.splice(0);
      if (f.length < 2) return null;
      const steps = f
        .slice(1)
        .map(([t], i) => t - f[i][0])
        .sort((a, b) => a - b);
      const sizes = f.map((x) => x[1]).sort((a, b) => a - b);
      return {
        fps: +((1000 * steps.length) / (f.at(-1)[0] - f[0][0])).toFixed(1),
        p95: Math.round(steps[Math.floor(0.95 * steps.length)]),
        draws: sizes[Math.floor(f.length / 2)],
        width: document.querySelector("canvas")?.width,
        heapMB: Math.round(performance.memory.usedJSHeapSize / 1e6),
      };
    };
  });
  await page.goto(url);
  const btn = (name) => page.getByRole("button", { name, exact: true });
  await page.locator(".world.lit").waitFor({ timeout: 15000 });
  console.log(
    browser.version(),
    await page.evaluate(() => {
      const gl = document.querySelector("canvas").getContext("webgl2");
      const debug = gl.getExtension("WEBGL_debug_renderer_info");
      return {
        gpu: debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
        pads: navigator.getGamepads?.().filter(Boolean).length,
        readyMs: Math.round(performance.now()),
        bytes: performance
          .getEntriesByType("resource")
          .reduce((n, e) => n + e.transferSize, 0),
      };
    }),
  );
  const measure = async (label, ms) => {
    await page.evaluate(() => window.metrics());
    await page.waitForTimeout(ms);
    console.log(label, await page.evaluate(() => window.metrics()));
  };
  await measure("intro", 3800);
  await page.screenshot({ path: "tests/shots/intro.png", scale: "css" });
  await btn("Xbox").waitFor();
  await measure("connection", 4500);
  for (let i = 0; i < 3; i++) {
    for (const layout of ["Xbox", "PS5 DualSense"]) {
      await btn(layout).click();
      await page.waitForTimeout(800);
    }
    console.log(
      "switch pair",
      i + 1,
      await page.evaluate(() => window.metrics()),
    );
  }
  await btn("Try demo mode").click();
  await measure("close-up", 4000);
});
