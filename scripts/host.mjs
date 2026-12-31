import { readFileSync } from "node:fs";

export const slugs = [
  "ps5-controller-test",
  "xbox-controller-test",
  "stick-drift-test",
  "faq",
  "terms",
  "privacy",
];
const security = {
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; frame-src 'none'",
  "Strict-Transport-Security": "max-age=31536000",
  "Permissions-Policy":
    "gamepad=(self), hid=(self), camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=()",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
};
const revalidate = [
  "/",
  "/*.html",
  ...slugs.map((s) => "/" + s),
  "/models/*",
  "/textures/*",
  "/*.css",
  "/*.svg",
  "/*.png",
  "/*.txt",
  "/*.xml",
  "/*.md",
];
const rules = [
  ...Object.entries(security).map(([name, value]) => ({
    path: "/*",
    name,
    value,
  })),
  ...revalidate.map((path) => ({
    path,
    name: "Cache-Control",
    value: "no-cache",
  })),
  {
    path: "/assets/*",
    name: "Cache-Control",
    value: "public, max-age=31536000, immutable",
  },
];

export function staticHeaders() {
  const paths = [...new Set(rules.map((r) => r.path))];
  return (
    paths
      .map((path) =>
        [
          path,
          ...rules
            .filter((r) => r.path === path)
            .map((r) => "  " + r.name + ": " + r.value),
        ].join("\n"),
      )
      .join("\n\n") + "\n"
  );
}

// Apply the same rules to local production previews and the browser suite.
export function previewHeaders(req, res, next) {
  const path = req.url.split("?")[0];
  for (const rule of rules) {
    const [start, end] = rule.path.split("*");
    if (
      end === undefined
        ? path === start
        : path.startsWith(start) && path.endsWith(end)
    )
      res.setHeader(rule.name, rule.value);
  }
  if (slugs.includes(path.slice(1)))
    req.url = path + ".html" + req.url.slice(path.length);
  next();
}

export function blueprint(production) {
  const node = readFileSync(".nvmrc", "utf8").trim();
  const { packageManager, engines } = JSON.parse(
    readFileSync("package.json", "utf8"),
  );
  if (node !== engines.node || !/^npm@\d+\.\d+\.\d+$/.test(packageManager))
    throw Error("Check Node/npm pins");
  return `# Generated with npm run render:config. Keep staging and production independent.
services:
  - type: web
    name: gamepad-x-ray-${production ? "production" : "staging"}
    runtime: static
    branch: main
    autoDeployTrigger: "off"
    buildCommand: npx --yes ${packageManager} ci --ignore-scripts --include=dev && npx --yes ${packageManager} run build
    staticPublishPath: ./dist
    envVars:
      - key: NODE_VERSION
        value: "${node}"
      - key: SKIP_INSTALL_DEPS
        value: "true"
      - key: SITE_STAGE
        value: ${production ? "production\n      - key: SITE_URL\n        sync: false" : "staging"}
    routes:
${slugs
  .map(
    (s) => `      - type: rewrite
        source: /${s}
        destination: /${s}.html`,
  )
  .join("\n")}
    headers:
${rules
  .map(
    ({ path, name, value }) => `      - path: "${path}"
        name: ${name}
        value: ${JSON.stringify(value)}`,
  )
  .join("\n")}
`;
}
