import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { preview } from "vite";
export async function runBrowser(test) {
  // Exercise the same site-wide policy that the static host will apply.
  const lines = readFileSync("dist/_headers", "utf8")
    .split("\n\n")[0]
    .trim()
    .split("\n")
    .slice(1);
  const headers = Object.fromEntries(
    lines.map((line) => {
      const colon = line.indexOf(":");
      return [line.slice(0, colon).trim(), line.slice(colon + 1).trim()];
    }),
  );
  const server = await preview({
    preview: { headers, host: "127.0.0.1", port: 0, open: false },
  });
  let browser;
  try {
    browser = await chromium.launch({
      channel: process.env.PADCHECK_CHANNEL || undefined,
      args: ["--enable-unsafe-swiftshader"],
    });
    await test(browser, server.resolvedUrls.local[0]);
  } finally {
    await browser?.close();
    server.httpServer.closeAllConnections();
    await server.close();
  }
}
