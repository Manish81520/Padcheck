# Gamepad X-Ray

Open **blender/PadCheck.blend** in Blender 5.2. The saved view is the studio pose at frame 96. Start playback at frame 1 to see the camera and lighting reveal, then the mechanical demonstration through frame 204. Use F12 for the Cycles image. Two original studio views are in **blender/renders**.

## Run locally

Use Node 26.5.1 (`nvm use`) and npm 12.2.3. Run `npm ci --ignore-scripts`, then `npm run dev -- --host 127.0.0.1`. For deployment, run `npm run build` and serve **dist** at the web root using HTTPS or localhost. Assets, measurements, sounds and the report stay local. The 3D view requires WebGL 2.

Choose **Try demo mode** to test the flow using Space or on-screen controls. Use Escape to exit a test. Demo input never becomes a device measurement. Audio starts muted. Reduced motion follows the operating system, including changes while running. Skip intro starts diagnostics immediately. If graphics fail, use the live 2D controls or retry 3D without resetting the current test.

For a physical run, connect a controller and press a button to make it visible. Only standard Gamepad mappings are accepted. If several devices appear, choose one. The browser or OS may reserve Home or hide touchpad presses. Skip unavailable controls. A skipped required step prevents a whole category from passing. Disconnecting ends the current run.

## Results and limits

The JSON report contains browser readings and estimates. The browser or driver may already filter the values. The app applies no dead zone to drift data. A ten-second sample yields center coordinates, mean radius, peak radius, axis standard deviations and radial standard deviation. The default attention thresholds are 0.065 mean, 0.12 peak or 0.028 axis noise. The adjustable thresholds in `src/domain/analyzers.ts` are heuristics. This tool has no manufacturer certification. The running session rejects out-of-bounds values, non-monotonic sampling and interruptions over 250 ms. Drift requires 100 or more browser polls over the ten-second measurement after a settling period. Repeated polls can represent the same device sample.

Stick completion requires 22 of 24 sectors at radius 0.76 or greater. Triggers must start released, show an intermediate value, reach 0.95 and return to 0.06 or less. Release deviation needs at least two completed cycles. Only a user response confirms a vibration test. The six patterns use standard dual rumble. No custom HID output packets, adaptive resistance or lightbar writes are sent.

Version 1 JSON includes the reported device name, layout, capabilities at selection, timestamps, per-test evidence, thresholds, sample count, duration, largest observed gap and any quality issue. Sampling statistics describe the measurement window. A confirmation or unsupported step has no sampled values. Completion and outcome are separate. An incomplete category cannot pass. A failed pattern remains a failure even in a partial run. All six patterns need confirmation for a vibration pass. Retry discards evidence for the current attempt. Switching devices starts a new run. Simulations omit hardware evidence and have a separate download name.

Motion is experimental and opt-in for one standard DualSense over USB using read-only WebHID. Only full 63-byte payloads for report 1 are accepted. Orientation is a relative estimate and requires physical validation. The reader decodes touch contacts and a battery code, without claiming a touch-surface test or calibrated battery percentage. Reports and feature flags follow the [Linux PlayStation driver](https://github.com/torvalds/linux/blob/master/drivers/hid/hid-playstation.c). Front proportions were checked against a [DualSense product photograph](https://www.canex.ca/fr/ps5-dualsense-controller-white-711719574293). The project contains original geometry and a custom home icon. The requested cinematic reference image was unavailable.

## Verification

Run the same checks as CI from a clean installation.

```sh
npm run lint
npm run format:check
npm run typecheck
npm run test:unit
npm run test:integration
npm run build
npm run check:site
npx playwright install chromium
npm run qa
PADCHECK_CHANNEL=chrome npm run profile
PADCHECK_CHANNEL=chrome npm run measure
npm audit --omit=dev
npm audit
```

The browser scripts launch and stop a local Vite production preview with the shared header rules from `scripts/host.mjs`. Set `PADCHECK_CHANNEL=chrome` for an installed Chrome. Captures go to ignored `tests/shots/`. The profile measures WebGL frames and draw calls at 1280 × 800 with device scale 2. It covers the intro, normal and reduced-motion idle, pointer response, three Xbox/DualSense round trips and a diagnostic close-up. The regression suite exercises normal and reduced motion and checks downloads, retry, context loss, keyboard control and a narrow viewport. Browser fixtures and Playwright demos cannot verify motors, USB report formats or wireless behavior. See PROGRESS.md for measured results.

## Code layout

- `src/app` owns a session engine per instance, the store, simulated input and React startup. A single application instance supplies the UI and scene. Button and axis samples stay outside React state.
- `src/domain` defines controller layouts, sequencing, evidence rules and report construction. `src/hardware` owns browser input, read-only HID and cancelable haptics.
- `src/features` provides guided instructions, results and 2D recovery. `src/rendering` owns the rig, camera, studio, guides, shaders and adaptive rendering budget. `src/shared` holds audio cues and `src/styles` holds CSS.
- `tests/unit`, `tests/integration` and `tests/e2e` separate evidence rules, simulated devices and browser flows. `blender/` contains source projects. `public/models/` holds the two compressed web assets.

## Compatibility and verification

| Environment | DualSense | Xbox | Evidence |
| --- | --- | --- | --- |
| Chrome on macOS | 3D and 2D demo | 3D and 2D demo | Local automated browser and fixture checks |
| Edge and other Chromium browsers | Standard mapping expected | Standard mapping expected | Unverified |
| Safari, Firefox, mobile browsers | Standard mapping if exposed | Standard mapping if exposed | Unverified. The phone viewport was emulated in Chrome |
| USB hardware | Buttons, sticks, triggers, optional rumble and opt-in motion | Standard controls and optional rumble | Both unverified |
| Bluetooth hardware | Standard controls and optional rumble. No motion test | Standard controls and optional rumble | Both unverified |

A missing Gamepad API leaves demo mode available. Missing WebGL 2, a model error or graphics context loss selects 2D. Rumble requires a usable actuator. An explicitly empty effects list disables it. The USB chooser filters for Sony 054c/0ce6 and requires a single visible gamepad. The browser cannot prove that an HID handle and a Gamepad index represent the same physical unit. Keep other units disconnected during motion tests.

## Static site and release

The tester stays in React and Three.js. Vite emits the home instructions, a standalone FAQ, PS5 and Xbox guides, stick drift methodology, draft terms, privacy policy and 404 page as plain HTML. See `scripts/pages.mjs`, `scripts/policies.mjs` and `scripts/site.mjs`. Guides and legal pages require no JavaScript or device access. The tester imports the scene lazily and requests only the selected GLB. The 2D fallback keeps the same session engine.

**Release is on hold.** See [RELEASE.md](RELEASE.md) for Render steps, legal review, manual approvals, device checks, security, indexing, monitoring and rollback. Use the separate `render.yaml` staging and `render.production.yaml` production Blueprints. Run `npm run render:config` after changing the shared header rules or tool pins. No catch-all SPA rewrite.

- A default build is a noindex staging artifact without a sitemap. For a production build, export `SITE_URL` as the approved HTTPS origin and run `SITE_STAGE=production npm run build`. The build emits absolute canonicals, social image URLs and the production sitemap. No production domain is configured in source.
- `npm run check:site` checks the generated host files and builds a reserved production fixture in memory. `npm run qa` also tests no-JavaScript navigation, unknown paths, MIME, cache and security policies on the local preview.
- `npm run measure` samples cold and warm loads, JS heap and interaction timings in desktop and CPU-throttled mobile Chromium. These are local lab observations. See [PROGRESS.md](PROGRESS.md) for the current run and remaining checks.

### Latest local verification · 2026-12-31

Lint, formatting, typecheck, 41 tests, build, site checks and Chromium workflows passed. Both npm audits returned zero known vulnerabilities. Mobile Lighthouse on the local production fixture measured 2.3 s LCP and zero CLS for the tester, with scores of 95 performance and 100 for accessibility, best practices and SEO. Live INP, Render delivery, hosted CI and physical controllers are unverified.

## Source

The Blender scripts are reproducible construction tools. Run build.py only in a saved, dedicated PadCheck.blend named scene PadCheck, with the directory structure preserved. It replaces the generated product collection and exports the GLB. Run showcase.py afterward to add the Blender light and mechanical animation. The web scene drives the GLB pivots directly. Geometry uses studio units. This is a visual model, not a dimensionally verified CAD file.

## DualSense and Xbox

Use the selector above the model to change the demo layout. The Xbox shell represents the Series X|S wireless controller. Xbox One, 360 and compatible standard XInput pads use that visual layout for shared controls. The two projects are **blender/PadCheck.blend** and **blender/PadCheck-Xbox.blend**. Start with either file at frame 96. Model proportions are visual estimates, with the original black and gold art direction on both. The models use a house icon and four gold position markers. Each arc faces the outer edge of its button cluster. Plain-text prompts identify the physical controls. Keep the existing rig node names when revising these markings.

A single recognized device starts automatically. With multiple controllers, choose the device by its browser name. Choosing another device starts a fresh run. If a browser conceals the identity, choose the layout first and select the connected device. Nonstandard mappings are flagged and excluded. OS-reserved inputs may still require Skip. The optional eighteenth slot is interpreted as Share or Touchpad click only for a recognized family. This is browser-dependent. Guide/Home may be intercepted. Xbox skips the DualSense-only motion path. Standard dual rumble requires a browser vibration actuator and user initiation.

The shared engine reads the [W3C standard mapping](https://www.w3.org/TR/gamepad/#remapping) using one profile per layout. The extra Xbox Share slot follows [Chromium's macOS Series controller mapping](https://github.com/chromium/chromium/blob/main/device/gamepad/gamepad_standard_mappings_mac.mm). The Xbox silhouette was checked against [Microsoft's product imagery](https://www.xbox.com/en-US/consoles/help-me-choose).

To regenerate, use the correct source project and run blender/scripts/build.py for DualSense or blender/scripts/xbox.py for Xbox via Python runpy.run_path with the absolute script path. Run showcase.py afterward. Back up hand edits before rebuilding. Both use the same geometry and studio helpers. Run `npm run pack:models` on the Blender exports, then `npm run build`. Each compressed GLB needs an EXT_meshopt_compression decoder. The site loads the selected model on demand. The packing script verifies the decoded attributes and triangle winding.

### Studio assets

Both builds generate a shared 512 × 256 linear HDR panorama at `src/rendering/studio.hdr`. Blender packs the environment into each project. Vite fingerprints the same panorama for Three.js, which prefilters it for material reflections. The loader waits for the panorama or falls back to direct lighting if it fails or stalls for six active seconds. A late panorama cannot change the lighting mid-intro. After shader compilation, the loader checks GPU completion and frame pacing with the full particle pass. The intro starts from its opening pose after warm-up. Slow devices can step down in quality before the reveal. The lowest tier can proceed even below the target frame rate.

The GLBs embed 256 × 256 tiling resin, roughness and grip maps. Each shell also uses a 512 × 384 contact map on its second UV set. The bake samples socket occlusion and short shadows around the controls at rest. Moving sticks and levers are excluded. Rerun the matching Blender build after moving controls or editing the shell. Rebuild both projects when changing shared materials or lighting.

Run `npm run test:integration` to decode both packed meshes, check the normals and triangles, and test control picking and simultaneous movement. Run `npm run qa` after the production build for browser image decoding, interactive demos, reports and recovery.
