import { chromium } from "playwright";
import { preview } from "vite";
export async function runBrowser(test) {
  const server = await preview({
    preview: { host: "127.0.0.1", port: 0, open: false },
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
