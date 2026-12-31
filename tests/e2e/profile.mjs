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
      // Measure actual WebGL submissions, including deliberate skipped refreshes.
      const duration = f.at(-1)[0] - f[0][0];
      const rendered = f.slice(1).filter(([, count]) => count > 0);
      const steps = rendered
        .slice(1)
        .map(([t], i) => t - rendered[i][0])
        .sort((a, b) => a - b);
      const sizes = rendered.map((x) => x[1]).sort((a, b) => a - b);
      return {
        fps: +((1000 * rendered.length) / duration).toFixed(1),
        p95: Math.round(steps[Math.floor(0.95 * steps.length)] ?? 0),
        draws: sizes[Math.floor(sizes.length / 2)] ?? 0,
        drawsPerSecond: Math.round(
          (1000 * rendered.reduce((sum, [, n]) => sum + n, 0)) / duration,
        ),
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
  await page.waitForTimeout(2200);
  await measure("connection idle", 4500);
  await page.screenshot({
    path: "tests/shots/connection-idle.png",
    scale: "css",
  });
  await page.mouse.move(800, 300);
  await measure("pointer response", 500);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(2200);
  await measure("reduced motion idle", 2000);
  await page.screenshot({
    path: "tests/shots/connection-static.png",
    scale: "css",
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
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
