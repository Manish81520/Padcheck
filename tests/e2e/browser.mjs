import { runBrowser } from "./launch.mjs";
import assert from "node:assert/strict";
await runBrowser(async (browser, url) => {
  for (const xbox of [false, true]) {
    const layout = xbox ? "xbox" : "dualsense";
    const page = await browser.newPage({
      viewport: xbox
        ? { width: 390, height: 844 }
        : { width: 1440, height: 900 },
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // A failed framebuffer blit can freeze the canvas while prompts advance.
    page.on("console", (message) => {
      if (
        /GL_INVALID_|GL_OUT_OF_MEMORY|WebGL: too many errors/.test(
          message.text(),
        )
      )
        errors.push(message.text());
    });
    const btn = (name) => page.getByRole("button", { name, exact: true });
    const heading = () => page.getByRole("heading").first().textContent();
    const shot = (name) =>
      page.screenshot({ path: "tests/shots/" + layout + "-" + name + ".png" });
    await page.goto(url);
    await btn("Try demo mode").waitFor();
    if (xbox) await btn("Xbox").click();
    await page
      .locator(".display-status, .loading-scene")
      .waitFor({ state: "detached" });
    await page.locator("canvas").waitFor();
    await page.waitForTimeout(350);
    await shot("connect");
    // Keep camera motion enabled through the Square → Up transition.
    if (!xbox) await page.emulateMedia({ reducedMotion: "no-preference" });
    await btn("Try demo mode").click();
    for (let i = 0; i < 16; i++) {
      const before = await heading();
      if (!i) {
        assert.equal(
          before,
          xbox ? "Press A to begin" : "Press Cross to begin",
        );
        await shot("first");
      }
      if (!xbox && i === 4) {
        assert.equal(before, "Press ↑");
        await page.locator('canvas[data-focused-button="12"]').waitFor();
        assert.equal(await page.evaluate(() => window.scrollY), 0);
        await shot("dpad-up");
        assert.deepEqual(errors, []);
        const { width, height } = page.viewportSize();
        await page.mouse.click(width / 2, height * 0.35);
      } else await page.keyboard.press("Space");
      await page
        .getByRole("heading", { name: before, exact: true })
        .waitFor({ state: "detached" });
      if (!xbox && i === 4) {
        assert.equal(await heading(), "Press →");
        await page.emulateMedia({ reducedMotion: "reduce" });
      }
    }
    for (let i = 0; i < 2; i++) {
      await shot("stick" + i);
      await btn("Preview movement").click();
      await page
        .getByRole("heading", {
          name: i ? "Release both sticks." : "Rotate the right stick slowly.",
          exact: true,
        })
        .waitFor();
    }
    await shot("drift");
    for (let i = 0; i < 3; i++) {
      await btn("Preview movement").waitFor();
      await shot("trigger" + i);
      await btn("Preview movement").click();
      await page.getByRole("heading", { name: "Release slowly." }).waitFor();
      await page
        .getByRole("heading", { name: "Release slowly." })
        .waitFor({ state: "detached" });
    }
    await shot("vibration");
    await btn("Preview").click();
    await btn("Continue").click();
    if (!xbox)
      await page.getByRole("heading", { name: "Tilt left." }).waitFor();
    if (!xbox)
      for (let i = 0; i < 5; i++) {
        const before = await heading();
        await btn("Preview movement").click();
        await page
          .getByRole("heading", { name: before, exact: true })
          .waitFor({ state: "detached" });
      }
    await btn("Test again").waitFor();
    await shot("result");
    assert.equal(
      await page.getByText("Not tested", { exact: true }).count(),
      xbox ? 5 : 6,
    );
    await btn("View detailed report").click();
    await page.getByRole("dialog").waitFor();
    const download = page.waitForEvent("download");
    await btn("Download report ↓").click();
    const file = await download;
    assert.equal(file.suggestedFilename(), "Gamepad-X-Ray-demo.json");
    const report = JSON.parse(
      await (
        await file.createReadStream()
      )
        .toArray()
        .then((parts) => Buffer.concat(parts).toString()),
    );
    assert.equal(report.simulated, true);
    assert.deepEqual(report.tests, {});
    assert.equal(report.layout, layout);
    await btn("Close report").click();
    await btn("Test again").click();
    await btn("Exit demo").click();
    assert.deepEqual(errors, []);
    assert.equal(await page.locator(".flatpad").count(), 0);
    await page.close();
    console.log("PASS full 3D demo and report", layout);
  }
});
