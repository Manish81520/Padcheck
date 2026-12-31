import assert from "node:assert/strict";
import { runBrowser } from "./launch.mjs";
await runBrowser(async (browser, url) => {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const count = { dualsense: 0, xbox: 0 };
  const studio = Promise.withResolvers();
  await page.route("**/studio-*.hdr", async (route) => {
    await studio.promise;
    await route.continue();
  });
  const gates = {
    dualsense: Promise.withResolvers(),
    xbox: Promise.withResolvers(),
  };
  await page.route("**/models/*.glb", async (route) => {
    const name = route.request().url().split("/").at(-1).split(".")[0];
    count[name]++;
    await gates[name].promise;
    await route.continue();
  });
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const poll = gl.clientWaitSync;
    gl.clientWaitSync = function (...args) {
      if (window.holdGpu) {
        window.gpuWaiting = true;
        return this.TIMEOUT_EXPIRED;
      }
      return poll.apply(this, args);
    };
    const decode = window.createImageBitmap.bind(window);
    const held = Promise.withResolvers();
    window.finishDecode = held.resolve;
    window.createImageBitmap = async (...args) => {
      await held.promise;
      if (window.broken) throw Error("Texture fixture");
      return decode(...args);
    };
  });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const setHidden = (hidden) =>
    page.evaluate((value) => {
      if (value)
        Object.defineProperty(document, "hidden", {
          configurable: true,
          value,
        });
      else delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
  const meter = page.getByRole("progressbar");
  const shot = (name) =>
    page.screenshot({ path: "tests/shots/load-" + name + ".png" });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByRole("status").filter({ hasText: "Loading model" }).waitFor();
  await page.waitForTimeout(420);
  assert.match(await page.title(), /^Gamepad X-Ray /);
  assert.equal(await page.locator(".brand").innerText(), "");
  await page.getByRole("img", { name: "Gamepad X-Ray" }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const selector of [
    ".load-title",
    ".load-caption",
    ".load-center button",
  ]) {
    const font = await page
      .locator(selector)
      .evaluate((el) => getComputedStyle(el).fontFamily);
    assert.match(font, /Exo 2 Variable/);
  }
  const icon = await page.locator('link[rel="icon"]').getAttribute("href");
  for (const selector of [".brand img", ".load-emblem img"]) {
    const logo = page.locator(selector);
    assert.equal(await logo.getAttribute("src"), icon);
    await logo.evaluate((image) => image.decode());
  }
  await shot("desktop");
  assert.equal(await meter.getAttribute("aria-valuenow"), "1");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  await shot("mobile");
  gates.dualsense.resolve();
  await page
    .getByRole("status")
    .filter({ hasText: "Decoding textures" })
    .waitFor();
  assert.equal(await meter.getAttribute("aria-valuenow"), "2");
  assert.equal(await page.locator(".world.lit").count(), 0);
  await page.evaluate(() => {
    window.holdGpu = true;
    window.finishDecode();
  });
  await page
    .getByRole("status")
    .filter({ hasText: "Rendering controller" })
    .waitFor();
  assert.equal(await page.locator(".world.lit").count(), 0);
  assert.equal(await meter.getAttribute("aria-valuenow"), "3");
  await page.waitForTimeout(250);
  assert.equal(await page.evaluate(() => !!window.gpuWaiting), false);
  studio.resolve();
  await page.waitForFunction(() => window.gpuWaiting);
  await page.waitForTimeout(300);
  assert.equal(await page.locator(".world.lit").count(), 0);
  assert.equal(await button("Use 2D").isVisible(), true);
  await page.evaluate(() => (window.holdGpu = false));
  await page.locator(".world.lit").waitFor();
  console.log("PASS loader stays through lighting and a delayed GPU frame");
  await page.waitForTimeout(1100);
  await shot("reveal");
  await button("Xbox").click();
  await page.getByRole("status").filter({ hasText: "Loading model" }).waitFor();
  await page.waitForTimeout(250);
  await shot("xbox");
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await page
      .locator(".loading-scene")
      .evaluate((el) => el.getAnimations({ subtree: true }).length),
    0,
  );
  await button("PS5 DualSense").click();
  await button("Xbox").click();
  gates.xbox.resolve();
  await page.locator(".loading-scene").waitFor({ state: "detached" });
  await button("PS5 DualSense").click();
  await page.waitForTimeout(350);
  await button("Xbox").click();
  await page.waitForTimeout(350);
  assert.deepEqual(count, { dualsense: 1, xbox: 1 });
  assert.deepEqual(errors, []);
  assert.equal(await page.locator(".flatpad").count(), 0);
  const loseGraphics = () =>
    page
      .locator(".world canvas")
      .evaluate((canvas) =>
        canvas
          .getContext("webgl2")
          .getExtension("WEBGL_lose_context")
          .loseContext(),
      );
  await loseGraphics();
  await page.getByText(/Graphics connection lost/).waitFor();
  await button("Retry 3D").click();
  await page
    .locator(".loading-scene,.display-status")
    .waitFor({ state: "detached" });
  assert.deepEqual(count, { dualsense: 1, xbox: 1 });
  await button("Try demo mode").click();
  await page.keyboard.press("Space");
  const second = page.getByRole("heading", { name: "Press B", exact: true });
  await second.waitFor();
  await setHidden(true);
  await loseGraphics();
  await page.getByText(/Graphics connection lost/).waitFor();
  await setHidden(false);
  await page.locator(".world canvas").waitFor();
  await page
    .locator(".loading-scene,.display-status")
    .waitFor({ state: "detached" });
  await second.waitFor();
  assert.deepEqual(count, { dualsense: 1, xbox: 1 });
  console.log("PASS automatic graphics recovery on wake at the same demo step");

  await page.reload({ waitUntil: "domcontentloaded" });
  await button("Use 2D").click();
  await setHidden(true);
  await setHidden(false);
  await page.getByText(/2D selected/).waitFor();
  assert.equal(await page.locator(".flatpad").count(), 1);
  // The direct light rig should still support a full retry without HDR.
  await page.route("**/studio-*.hdr", (route) => route.abort());
  await page.addInitScript(() => {
    window.broken = true;
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.evaluate(() => window.finishDecode());
  await page.getByText(/3D model unavailable/).waitFor();
  assert.equal(await page.locator(".flatpad").count(), 1);
  await page.evaluate(() => (window.broken = false));
  await button("Retry 3D").click();
  await page
    .locator(".loading-scene,.display-status")
    .waitFor({ state: "detached" });
  assert.equal(await page.locator(".world canvas").count(), 1);
  assert.deepEqual(errors, []);
  console.log("PASS texture failure and retry");
  console.log(
    "PASS model transfer, delayed texture decode, intro, reduced motion and cached switches",
  );
});
