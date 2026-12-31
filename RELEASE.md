# Gamepad X-Ray release checklist

**Hold for approval.** Creating or syncing a Blueprint can publish a site, even with automatic deploys off. No live domain is assumed. Keep any unapproved build local. The default build has a robots noindex directive on every HTML page. That is not access control.

## Before any publish

- Require review for main and protected release tags, successful Gamepad X-Ray / verify checks, a current branch, no forced pushes or deletions and independent approval of production changes. Restrict repository and Render admins, require MFA, limit the GitHub app to this repo and keep deployment hooks private. Keep Auto Sync and Auto-Deploy off. Review changes to workflows, host settings, dependency integrity, models and license notices.
- Reconcile local work with the intended revision, including the prior sleep recovery changes. CI uses read-only contents, no retained Git credentials, [SHA-pinned actions](https://docs.github.com/en/actions/reference/security/secure-use), pinned tools and a frozen npm install with dependency lifecycle scripts disabled. Review upstream SHA updates, npm advisories and lockfile diffs. Scan history privately before first release and rotate any exposed credentials. The source pattern check is limited. No runtime secrets belong in a static site or a Vite environment variable.
- Complete the README checks and record the approved SHA, Node/npm versions, artifact checksums, previous working deploy and matching host configuration. Keep an offline copy. Only publish dist, never the repository, Blender sources or tests.
- Legal review must identify the operator and contact channel, determine governing law, applicable privacy rights, retention and processor terms, review trademark/model rights, limitations and third-party notices, then date and approve both drafts in scripts/policies.mjs. Remove the draft notices only after approval. Review [GSAP terms](https://gsap.com/community/standard-license/) and the bundled font, decoder and library licenses. Do not assume host log retention or compliance. [Render does not expose static-site logs](https://render.com/docs/logging). Confirm infrastructure practices separately.

## Render Static Sites

1. After authorization to publish staging, open **Render Dashboard → New → Blueprint**, connect the approved repository and select main at the reviewed SHA. Set Blueprint Path to `render.yaml`. Review the plan and ensure it creates only the staging static site. Disable Auto Sync in Blueprint settings and confirm service Auto-Deploy is off. Check the staging hostname supplied by Render. No production URL or sitemap should be present.
2. Both [Blueprints](https://render.com/docs/infrastructure-as-code) set runtime static, root at repository root, `NODE_VERSION=26.5.1`, `SKIP_INSTALL_DEPS=true`, publish directory `./dist` and the following build command. The manual installation follows [Render's static site settings](https://render.com/docs/static-sites).

   ```sh
   npx --yes npm@12.2.3 ci --ignore-scripts --include=dev && npx --yes npm@12.2.3 run build
   ```

3. Complete the smoke and hardware checks below. Record results and require separate production approval. Check that main still points at the same SHA. Create a **separate** Blueprint using path `render.production.yaml`, Auto Sync off. At creation, set `SITE_URL` to the approved canonical HTTPS origin only. The production build fails without it. Confirm `SITE_STAGE=production`, preview the plan, verify the host and apply. The origin is public build input. Changing it requires a new build. No environment prefix exposing settings to the client is needed.
4. Add only the selected apex or www hostname first under **Settings → Custom Domains**. Apply the exact DNS records shown by Render, verify ownership and wait for TLS. [Render redirects HTTP to HTTPS and pairs apex/www](https://render.com/docs/custom-domains). Confirm the alternate redirects to the chosen host with path and query intact. Disable the default onrender.com subdomain after verification to prevent a second public origin. If using a different alias, configure a permanent host redirect at the DNS/CDN provider that supports HTTP redirects. DNS records alone cannot redirect HTTP. Never use a wildcard rewrite to the tester.
5. Verify the actual edge responses below. For subsequent releases manually sync reviewed Blueprint changes and use **Manual Deploy → Deploy a specific commit** for the approved SHA on each site. Audit old or dashboard-only header and route rules for conflicts because [Render retains omitted rules](https://render.com/docs/blueprint-spec).

### Hosting and security checks

- Generate the two manifests and the portable `public/_headers` with `npm run render:config` after changing scripts/host.mjs. Render uses the manifests. The Vite preview exercises the same rule definitions. The six clean paths rewrite only to their own HTML documents. Alternate file URLs carry the clean canonical because [Render serves existing files ahead of redirects](https://render.com/docs/redirects-rewrites). Verify unknown paths return HTTP 404, including nested URLs and missing assets. A branded 404.html is included. Check whether the edge uses it or its default 404 body.
- For each host set `ORIGIN` to its real HTTPS origin. Check both GET and HEAD in a clean browser and with curl. Repeat after rollback and verify the actual final URL. Use an emitted hashed asset name from the current build.

  ```sh
  curl -sSI "http://${ORIGIN#https://}/stick-drift-test"
  curl -sSI "$ORIGIN/"
  curl -sSI "$ORIGIN/models/dualsense.glb"
  curl -sSI "$ORIGIN/models/xbox.glb"
  curl -sSI "$ORIGIN/does-not-exist"
  curl -fsS "$ORIGIN/robots.txt"
  curl -fsS "$ORIGIN/sitemap.xml"  # production only
  ```

- HTML, SVG, CSS, preview images, licenses, robots, sitemap, GLBs and textures must revalidate. Only fingerprinted /assets/ files may have one-year immutable caching. Verify repeat loads, ETags or Last-Modified and updates to stable paths. Check JS, HTML, CSS, XML, fonts and images have corresponding MIME types, GLBs return binary data (prefer model/gltf-binary), HDR loads and no asset returns HTML. Meshopt WASM is embedded.
- Verify [response headers](https://cheatsheetseries.owasp.org/cheatsheets/HTTP_Headers_Cheat_Sheet.html) on the live host. HSTS lasts one year without subdomain inclusion or preload. Check DENY and frame-ancestors, nosniff, no-referrer, self-only Gamepad and HID, unrelated permissions disabled, no forms, objects or frames. [CSP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src) allows same-origin scripts and WebAssembly compilation for Meshopt. Inline styles support animations and dynamic sizing. Blob images and fetches support embedded textures. No general script eval or inline JS. Check for policy errors and unexpected network requests on model switch, retry and report export. Confirm no third-party scripts or analytics have been injected.
- Review untrusted device names as text, invalid readings, malformed USB reports and canceled permissions. No secrets, database, server session, remote report upload or HTML injection are needed. A compromised same-origin script could access live inputs. Keep all executable assets local and watch dependencies.

### Acceptance matrix

Record date, OS, browser/version, controller revision, connection, result and exceptions. Run on actual hardware with a known good data cable and separately after wireless pairing. Keep reports private.

| Device | USB | Bluetooth |
| --- | --- | --- |
| PS5 DualSense | Standard sequence, touchpad click if mapped, rumble and optional WebHID checks | Repeat standard sequence and supported rumble, skip USB motion |
| Xbox Series or compatible Xbox | Standard sequence, Guide/Share if exposed, supported rumble, no motion | Repeat on a Bluetooth-capable pad, no motion |

For each cell verify wake, layout selection, single and multiple devices, every exposed button and release, independent stick rotations, hands-off drift, gradual single and simultaneous triggers, six rumble confirmations where available, skip/retry, disconnect, reconnect, sleep/unlock and export. A missing capability must never count as a pass. Confirm demo values cannot enter a hardware report. For USB motion use one DualSense, decline then allow the filtered chooser, verify tilt axes, disconnect and revoke permission. Do not infer identity from index alone.

Exercise Chrome, Edge, Safari, Firefox and a lower-powered phone. Check 200% zoom, Tab and Shift+Tab, Enter, Space, Escape, dialog focus, reduced motion, full screen, cold and warm starts, missing WebGL, failed GLB or image, 2D choice, retry, context loss and background recovery. Compare normal-motion controller views to approved captures. Measure a longer switching session with GPU memory tooling.

### Search, monitoring and rollback

- Inspect raw HTML and JavaScript-disabled navigation for all seven pages. Validate JSON-LD with Schema.org and relevant Google tools. Match each [canonical](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls), Open Graph URL and [sitemap location](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) to an HTTPS 200, and inspect the two Blender previews. Check production has no noindex header or meta tag. Keep staging crawlable so [noindex can be read](https://developers.google.com/search/docs/crawling-indexing/block-indexing).
- The wildcard robots rule permits Googlebot, Bingbot and [OAI-SearchBot](https://developers.openai.com/api/docs/bots/), along with other crawlers. Do not trust user-agent strings for privileged access. If a firewall is added verify [Googlebot](https://developers.google.com/search/docs/crawling-indexing/verifying-googlebot), [Bingbot](https://www.bing.com/webmasters/help/how-to-verify-bingbot-3905dc26) and official OpenAI IP lists. Do not serve different content to bots. Follow [Google's AI features guidance](https://developers.google.com/search/docs/appearance/ai-features). No ranking or rich-result guarantee.
- Once approved and live, verify ownership with DNS in Google Search Console and Bing Webmaster Tools. Submit /sitemap.xml, inspect homepage and guides, check selected canonicals, indexing, mobile rendering and exclusions. Monitor [field vitals](https://web.dev/articles/vitals) at the 75th percentile separately by device when sufficient data exists. The lab never establishes field INP.
- Before launch assign an operator, enable Render deploy-failure notifications and configure external HTTPS probes for home content, a guide, a model, robots, production sitemap and a negative 404. Alert on two successive failures, certificate expiry, unexpected redirects or header drift. Use synthetic requests without device data. Recheck the browser flow after deploys.
- On a regression pause releases. In Render **Events → previous successful deploy → Rollback** and confirm. Restore matching headers, redirects and environment separately, as [rollback scope varies](https://render.com/docs/rollbacks). If the artifact expired, redeploy the reviewed revision. Confirm the edge has refreshed unversioned paths, repeat smoke checks and reload any stale tabs with missing chunk URLs. Record the incident and fix forward only with review.
