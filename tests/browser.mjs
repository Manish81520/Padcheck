import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const heading = () => page.getByRole("heading").first().textContent();
  const shot = (name) =>
    page.screenshot({ path: "tests/shots/" + name + ".png" });
  await page.goto(process.env.PADCHECK_URL || "http://127.0.0.1:5173/");
  await btn("Try demo mode").waitFor();
  await shot("connect");
  await btn("Try demo mode").click();
  for (let i = 0; i < 16; i++) {
    const before = await heading();
    if (!i) await shot("cross");
    await page.keyboard.press("Space");
    await page
      .getByRole("heading", { name: before, exact: true })
      .waitFor({ state: "detached" });
  }
  for (let i = 0; i < 2; i++) {
    await shot("stick" + i);
    const before = await heading();
    await btn("Preview movement").click();
    await page
      .getByRole("heading", { name: before, exact: true })
      .waitFor({ state: "detached" });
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
  for (let i = 0; i < 5; i++) {
    const before = await heading();
    await btn("Preview movement").click();
    await page
      .getByRole("heading", { name: before, exact: true })
      .waitFor({ state: "detached" });
  }
  await shot("result");
  assert.equal(await page.getByText("Not tested", { exact: true }).count(), 6);
  await btn("View detailed report").click();
  await page.getByRole("dialog").waitFor();
  await btn("Close report").click();
  await btn("Test again").click();
  await btn("Exit demo").click();
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("mobile");
  await btn("Xbox").click();
  await btn("Try demo mode").click();
  assert.equal(await heading(), "Press A to begin");
  await page.keyboard.press("Space");
  await page.getByRole("heading", { name: "Press B", exact: true }).waitFor();
  await shot("xbox-b");
  await btn("Exit demo").click();
  await btn("PS5 DualSense").click();
  await btn("Try demo mode").click();
  assert.equal(await heading(), "Press × to begin");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
