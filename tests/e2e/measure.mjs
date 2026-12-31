import { runBrowser } from "./launch.mjs";

// Local lab samples only. Chromium event timing is a proxy for responsiveness,
// not a field INP percentile. Heap excludes textures and other GPU allocations.
await runBrowser(async (browser, url) => {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1280, height: 800 },
      deviceScaleFactor: 2,
      isMobile: mobile,
      hasTouch: mobile,
    });
    const client = await page.context().newCDPSession(page);
    if (mobile)
      await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.addInitScript(() => {
      const stats = (window.lab = { lcpMs: null, cls: 0, maxEventMs: null });
      const observe = (type, fn) =>
        new PerformanceObserver((list) =>
          list.getEntries().forEach(fn),
        ).observe({ type, buffered: true, durationThreshold: 16 });
      observe("largest-contentful-paint", (entry) => {
        stats.lcpMs = Math.round(entry.startTime);
        stats.element = entry.element?.className || entry.element?.tagName;
      });
      observe("layout-shift", (entry) => {
        if (!entry.hadRecentInput) stats.cls += entry.value;
      });
      observe("event", (entry) => {
        if (entry.interactionId)
          stats.maxEventMs = Math.max(stats.maxEventMs, entry.duration);
      });
    });
    for (const cache of ["cold", "warm"]) {
      await page.goto(url, { waitUntil: "domcontentloaded" });
      await page.locator(".world.lit canvas").first().waitFor();
      const sceneMs = await page.evaluate(() => Math.round(performance.now()));
      const demo = page.getByRole("button", { name: "Try demo mode" });
      await demo.waitFor();
      await page.waitForTimeout(900);
      await demo.click();
      await page
        .getByRole("heading", { name: "Press Cross to begin" })
        .waitFor();
      await page.keyboard.press("Space");
      await page.getByRole("heading", { name: "Press Circle" }).waitFor();
      const stats = await page.evaluate(() => ({
        ...window.lab,
        transferKiB: Math.round(
          performance
            .getEntriesByType("resource")
            .reduce((n, e) => n + e.transferSize, 0) / 1024,
        ),
      }));
      const { usedSize } = await client.send("Runtime.getHeapUsage");
      console.log(
        browser.version(),
        mobile ? "mobile 4x CPU" : "desktop",
        cache,
        { sceneMs, ...stats, heapMB: Math.round(usedSize / 1e6) },
      );
    }
    await page.close();
  }
});
