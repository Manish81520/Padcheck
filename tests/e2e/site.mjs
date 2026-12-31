import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { runBrowser } from "./launch.mjs";
import { slugs } from "../../scripts/host.mjs";

async function checkTypography(page) {
  await page.evaluate(() => document.fonts.ready);
  assert(
    await page.evaluate(() =>
      [...document.fonts].some(
        (font) =>
          font.family.includes("Exo 2 Variable") && font.status === "loaded",
      ),
    ),
    "Exo 2 loaded on " + page.url(),
  );
  const families = await page
    .locator("h1, h2, h3, p, .reading a, .reading li, .demo")
    .evaluateAll((elements) =>
      elements.map((el) => getComputedStyle(el).fontFamily),
    );
  for (const family of families) assert.match(family, /^"?Exo 2 Variable/);
}

await runBrowser(async (browser, url) => {
  const page = await browser.newPage({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 640 },
  });
  const requests = [];
  page.on("request", (r) => requests.push(r.url()));
  for (const slug of ["", ...slugs]) {
    const response = await page.goto(url + slug);
    assert.equal(response.status(), 200);
    assert.equal(await page.locator("h1").count(), 1);
    await checkTypography(page);
    const info = page.getByRole("contentinfo");
    for (const name of ["FAQ", "Terms"]) {
      const link = info.getByRole("link", { name, exact: true });
      assert.equal(await link.getAttribute("href"), "/" + name.toLowerCase());
      assert.equal(
        await page.getByRole("link", { name, exact: true }).count(),
        1,
      );
    }
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.match(response.headers()["content-type"], /text\/html/);
    assert.match(
      response.headers()["content-security-policy"],
      /frame-ancestors 'none'/,
    );
    assert.match(
      response.headers()["content-security-policy"],
      /wasm-unsafe-eval/,
    );
    assert.match(
      response.headers()["permissions-policy"],
      /gamepad=\(self\), hid=\(self\)/,
    );
    assert.equal(response.headers()["x-frame-options"], "DENY");
    assert.equal(response.headers()["x-content-type-options"], "nosniff");
    assert.equal(
      response.headers()["strict-transport-security"],
      "max-age=31536000",
    );
    assert.equal(response.headers()["cache-control"], "no-cache");
  }
  assert(requests.every((r) => r.startsWith(url) && !r.endsWith(".glb")));
  await page.goto(url);
  assert.equal(
    await page.getByText("Why is my controller missing?").count(),
    0,
  );
  await page.getByRole("link", { name: "FAQ", exact: true }).click();
  await page.waitForURL(url + "faq");
  await page
    .getByRole("heading", { name: "Why is my controller missing?" })
    .waitFor();
  await page.getByRole("link", { name: "Terms", exact: true }).focus();
  await page.keyboard.press("Enter");
  await page.waitForURL(url + "terms");
  await page.locator("footer").getByText("Privacy Policy").click();
  await page.waitForURL(url + "privacy");
  await page.getByRole("link", { name: "Tester", exact: true }).click();
  await page.waitForURL(url);
  for (const name of [
    "unknown",
    "assets/missing.js",
    "missing.html",
    "models/missing.glb",
  ])
    assert.equal((await page.request.get(url + name)).status(), 404, name);
  for (const file of [
    "models/dualsense.glb",
    "models/xbox.glb",
    "textures/grip-normal.png",
    "reading.css",
    "Studio.png",
    "gamepad-x-ray.svg",
    "robots.txt",
    "THIRD-PARTY-NOTICES.md",
    ...readdirSync("dist/assets").map((f) => "assets/" + f),
  ]) {
    const response = await page.request.get(url + file);
    assert.equal(response.status(), 200, file);
    const headers = response.headers();
    assert.equal(
      headers["cache-control"],
      file.startsWith("assets/")
        ? "public, max-age=31536000, immutable"
        : "no-cache",
      file + " " + headers["cache-control"],
    );
    const mime = {
      js: /javascript/,
      css: /text\/css/,
      glb: /model\/gltf-binary|application\/octet-stream/,
      svg: /image\/svg/,
      png: /image\/png/,
      woff2: /font\/woff2/,
    }[file.split(".").at(-1)];
    if (mime) assert.match(headers["content-type"], mime, file);
  }
  await page.close();
  const live = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
  });
  await live.addInitScript(() =>
    Object.defineProperty(window, "WebGL2RenderingContext", {
      value: undefined,
    }),
  );
  const resources = [];
  live.on("request", (req) => resources.push(req.url()));
  await live.goto(url);
  const guides = live.getByRole("link", {
    name: "Scroll to controller guides",
  });
  await guides.waitFor();
  await checkTypography(live);
  assert.equal(await live.locator('header a[href="#guides"]').count(), 0);
  for (const [width, height] of [
    [320, 480],
    [390, 844],
    [540, 320],
    [568, 320],
    [620, 380],
    [721, 700],
    [1440, 900],
  ]) {
    await live.setViewportSize({ width, height });
    await live.evaluate(() => window.scrollTo(0, 0));
    assert(
      await guides.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        const fullscreen = document
          .querySelector('[aria-label="Fullscreen"]')
          .getBoundingClientRect();
        const demo = document.querySelector(".demo").getBoundingClientRect();
        return (
          Math.abs(rect.right - fullscreen.right) < 1 &&
          Math.abs(innerHeight - rect.bottom - fullscreen.top) < 2 &&
          rect.left > demo.right &&
          rect.width >= 44 &&
          rect.height >= 44 &&
          el.contains(
            document.elementFromPoint(
              rect.left + rect.width / 2,
              rect.top + rect.height / 2,
            ),
          )
        );
      }),
      "Guides at " + width,
    );
    for (const name of ["FAQ", "Terms"]) {
      const link = live.getByRole("link", { name, exact: true });
      assert.equal(await link.count(), 1);
      assert(
        await link.evaluate(
          (el) =>
            el.closest("footer") !== null &&
            el.getBoundingClientRect().right <= innerWidth,
        ),
        name + " at " + width,
      );
    }
  }
  await live.setViewportSize({ width: 390, height: 844 });
  const arrow = live.locator(".guide-link");
  const glow = () =>
    arrow.evaluate((el) => getComputedStyle(el, "::before").animationName);
  assert.equal(await glow(), "none");
  await live.emulateMedia({ reducedMotion: "no-preference" });
  assert.equal(await glow(), "guide-glow");
  await live.evaluate(() => window.scrollTo(0, 12));
  await arrow.waitFor({ state: "hidden" });
  assert(await arrow.evaluate((el) => el.inert));
  await live.evaluate(() => window.scrollTo(0, 0));
  await guides.waitFor();
  await live.emulateMedia({ reducedMotion: "reduce" });
  await guides.focus();
  await live.keyboard.press("Enter");
  await live.waitForURL(url + "#guides");
  await arrow.waitFor({ state: "hidden" });
  await live.keyboard.press("Tab");
  assert.equal(
    await live.evaluate(() => document.activeElement.pathname),
    "/ps5-controller-test",
  );
  assert(
    resources.every((r) => r.startsWith(url) && !r.match(/\.glb$|\/Scene-/)),
  );
  console.log(
    "PASS no-JS navigation, mobile guides, 404s, response headers, cache, MIME and no-WebGL loading",
  );
});
