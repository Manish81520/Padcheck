import { policies } from "./policies.mjs";
import { appendFileSync, readFileSync } from "node:fs";
import { home, pages } from "./pages.mjs";
import { slugs, previewHeaders } from "./host.mjs";

export function siteOrigin(stage = "staging", url) {
  if (stage === "staging") return "";
  if (
    stage !== "production" ||
    !url ||
    !/^https:\/\/[a-z0-9.-]+\/?$/i.test(url) ||
    new URL(url).origin !== url.replace(/\/$/, "")
  )
    throw Error(
      "Production requires SITE_URL set to the canonical HTTPS origin without path, credentials, port or query",
    );
  return new URL(url).origin;
}

const footer = `<footer class="reading"><nav aria-label="Site links">
<a href="/">Tester</a><a href="/#guides">Guides</a><a href="/faq">FAQ</a><a href="/terms">Terms</a><a href="/privacy">Privacy Policy</a><a href="/THIRD-PARTY-NOTICES.md">Third-party licenses</a></nav>
<p>Gamepad X-Ray is an independent diagnostic tool. It is not affiliated with Sony or Microsoft.</p></footer>`;
const missing = {
  title: "Page not found",
  description: "This page could not be found.",
  body: '<p>Check the address or <a href="/">return to Gamepad X-Ray</a>.</p>',
};

function metadata(origin, slug, page) {
  const title = page === home ? page.title : page.title + " | Gamepad X-Ray";
  const url = origin + "/" + slug;
  const indexable = origin && page !== missing;
  const preview = slug === "xbox-controller-test" ? "Xbox" : "Studio";
  const data = {
    "@context": "https://schema.org",
    "@type": page === home ? "WebApplication" : "WebPage",
    name: page === home ? "Gamepad X-Ray" : page.title,
    description: page.description,
    ...(page === home && {
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any",
      browserRequirements:
        "JavaScript and standard Gamepad API for hardware diagnostics",
    }),
    ...(indexable && { url }),
  };
  return `<title>${title}</title>
 <meta name="description" content="${page.description}">
 <meta name="robots" content="${indexable ? "index,follow" : "noindex,follow"}">
 <meta property="og:title" content="${title}">
 <meta property="og:description" content="${page.description}">
 <meta property="og:site_name" content="Gamepad X-Ray">
 <meta property="og:type" content="website">
 ${
   indexable
     ? `<link rel="canonical" href="${url}">
 <meta property="og:url" content="${url}">
 <meta property="og:image" content="${origin}/${preview}.png">
 <meta property="og:image:alt" content="Black and gold ${preview === "Xbox" ? "Xbox" : "DualSense"} controller rendered in Blender">
 <meta name="twitter:card" content="summary_large_image">`
     : ""
 }
 ${page === missing ? "" : `<script type="application/ld+json">${JSON.stringify(data).replaceAll("<", "\\u003c")}</script>`}`;
}

export function documents(origin) {
  const docs = new Map();
  for (const slug of [...slugs, "404"]) {
    const page = slug === "404" ? missing : (pages[slug] ?? policies[slug]);
    docs.set(
      slug + ".html",
      `<!doctype html><html lang="en"><head><meta charset="utf-8">
 <meta name="viewport" content="width=device-width, initial-scale=1">
 <link rel="icon" href="/gamepad-x-ray.svg"><link rel="stylesheet" href="/reading.css">
 ${metadata(origin, slug, page)}</head>
 <body><main class="reading">
 <a class="wordmark" href="/"><img src="/gamepad-x-ray.svg" alt="" width="36" height="44">Gamepad X-Ray</a>
 <h1>${page.title}</h1>${page.body}</main>${footer}</body></html>`,
    );
  }
  docs.set(
    "robots.txt",
    "User-agent: *\nAllow: /\n" +
      (origin ? "Sitemap: " + origin + "/sitemap.xml\n" : ""),
  );
  if (origin)
    docs.set(
      "sitemap.xml",
      `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${["", ...slugs].map((slug) => `  <url><loc>${origin}/${slug}</loc></url>`).join("\n")}
</urlset>\n`,
    );
  return docs;
}

export function site() {
  const origin = siteOrigin(process.env.SITE_STAGE, process.env.SITE_URL);
  const docs = documents(origin);
  return {
    name: "static-guides",
    transformIndexHtml(html) {
      return html
        .replace("<!--metadata-->", metadata(origin, "", home))
        .replace("<!--guides-->", home.body + footer);
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url.split("?")[0].slice(1);
        const name = slugs.includes(path) ? path + ".html" : path;
        if (!docs.has(name)) return next();
        res.setHeader(
          "Content-Type",
          name.endsWith(".html")
            ? "text/html; charset=utf-8"
            : name.endsWith(".xml")
              ? "application/xml"
              : "text/plain",
        );
        res.end(docs.get(name));
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use(previewHeaders);
    },
    writeBundle({ dir }) {
      // Vite's JS license inventory misses CSS imports and embedded notices.
      const gsap = readFileSync("node_modules/gsap/gsap-core.js", "utf8").match(
        /\/\*!.*?\*\//s,
      )?.[0];
      if (!gsap) throw Error("Check the GSAP notice before distributing");
      appendFileSync(
        dir + "/THIRD-PARTY-NOTICES.md",
        "\n## Exo 2 (@fontsource-variable/exo-2)\n\n" +
          readFileSync(
            "node_modules/@fontsource-variable/exo-2/LICENSE",
            "utf8",
          ) +
          "\n\n## GSAP notice\n\n" +
          gsap +
          "\n\n" +
          "## Additional MIT notices\n\n" +
          "React Three Fiber — Copyright (c) 2019-2025 Poimandres\n" +
          "https://github.com/pmndrs/react-three-fiber/blob/v9.8.2/LICENSE\n\n" +
          "maath — upstream notice, Copyright © 2026 Isaac Mason\n" +
          "https://github.com/pmndrs/maath/blob/main/LICENSE\n\n" +
          "## meshoptimizer decoder (MIT)\n\n" +
          readFileSync("node_modules/meshoptimizer/LICENSE.md", "utf8"),
      );
    },
    generateBundle() {
      for (const [fileName, source] of docs)
        this.emitFile({ type: "asset", fileName, source });
      for (const fileName of ["Studio.png", "Xbox.png"])
        this.emitFile({
          type: "asset",
          fileName,
          source: readFileSync("blender/renders/" + fileName),
        });
    },
  };
}
