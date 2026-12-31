import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { build } from "vite";
import { slugs } from "../scripts/host.mjs";
import { siteOrigin } from "../scripts/site.mjs";

for (const url of [
  undefined,
  "http://invalid.test",
  "https://name@host.test",
  "https://host.test/path",
  "https://host.test?x",
]) {
  assert.throws(() => siteOrigin("production", url));
}
const origin = "https://fixture.invalid";
assert.equal(siteOrigin("staging", origin), "");
const local = (name) => readFileSync("dist/" + name, "utf8");
const paths = ["", ...slugs];
const names = paths.map((path) => (path || "index") + ".html");
if (process.env.SITE_STAGE !== "production") {
  assert(!existsSync("dist/sitemap.xml"));
  assert(!local("robots.txt").includes("Sitemap:"));
  for (const name of names) {
    assert.match(local(name), /noindex,follow/);
    assert(!local(name).includes('rel="canonical"'));
  }
}
for (const file of readdirSync("dist/assets"))
  assert.match(file, /-[\w-]{8}\.[a-z0-9]+$/i);
assert.match(local("THIRD-PARTY-NOTICES.md"), /meshoptimizer decoder/);
assert.match(local("THIRD-PARTY-NOTICES.md"), /Exo 2 Project Authors/);
assert.match(local("404.html"), /noindex,follow/);
// Rebuild production in memory only. No fixture host in the publish directory.
process.env.SITE_STAGE = "production";
process.env.SITE_URL = origin;
const { output } = await build({ build: { write: false }, logLevel: "error" });
const files = new Map(output.map((f) => [f.fileName, f.source]));
const sitemap = files.get("sitemap.xml");
assert.deepEqual(
  [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]),
  paths.map((p) => origin + "/" + p),
);
assert.equal(
  files.get("robots.txt"),
  "User-agent: *\nAllow: /\nSitemap: " + origin + "/sitemap.xml\n",
);
const titles = new Set();
for (const [i, name] of names.entries()) {
  const html = files.get(name);
  const url = origin + "/" + paths[i];
  assert(html.includes('rel="canonical" href="' + url + '"'));
  assert(html.includes('property="og:url" content="' + url + '"'));
  const image = html.match(/property="og:image" content="([^"]+)"/)[1];
  assert(files.has(new URL(image).pathname.slice(1)));
  assert(!html.includes("noindex"));
  assert.equal(
    JSON.parse(html.match(/application\/ld\+json">([^<]+)/)[1]).url,
    url,
  );
  assert.equal(html.match(/<h1\b/g).length, 1);
  titles.add(html.match(/<title>(.*?)<\/title>/)[1]);
  for (const [, href] of html.matchAll(/href="(\/[^"#]*)/g)) {
    const path = href.slice(1);
    assert(
      paths.includes(path) || files.has(path) || existsSync("dist/" + path),
      href,
    );
  }
}
assert.equal(titles.size, names.length);
console.log(
  "PASS staging safeguards, production URLs, metadata, crawl links, asset names and notices",
);
