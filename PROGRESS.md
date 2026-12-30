# Gamepad X-Ray
- [x] Check Blender MCP, preserve the existing session, open a clean project.
- [x] Model and inspect the controller. Export the rig and render previews.
- [x] Validate the WebGL opening, camera moves and Cross interaction.
- [x] Connect live input and guided tests, with simulation isolated.
- [x] Check reports, keyboard use, viewport sizes and browser behavior.

Inspected local Cycles and live WebGL previews. Ran the browser demo end to end using in-app Playwright controls, including keyboard input, report download and restart. Checked narrow and wide viewports. Standalone Chromium launch was sandbox-blocked. Vite warns about the lazy WebGL bundle size. Physical device behavior, sustained frame rate and matching the missing reference image remain unverified.

## Two-controller extension

- Built the Series X|S model through Blender MCP and re-exported the approved DualSense. Both GLBs use Meshopt compression. Combined transfer size fell from 7,793,320 to 5,043,892 bytes before HTTP encoding.
- Shared one diagnostics sequence and rig driver. Checked controller selection, Xbox input prompts, offset stick guides, triggers, report, switching back to DualSense and phone layout in the browser.
- Production build and 20 Vitest checks passed. Gamepad and actuator input tests used fixtures. No claims of physical USB, Bluetooth, motion or motor verification.

## Production review of e2b9087

Started on a clean main branch. The Blender projects and both compressed models are unchanged. The following results supersede the earlier local verification notes.

- M01 moved sequencing, reporting, analyzers and controller profiles into the domain layer. An engine instance owns state, timers, simulation and hardware adapters. React observes step changes while the rig reads high-frequency samples directly. Split the rig, studio and visual effects from scene orchestration. Type checking and the original 20 checks passed after the move.
- M02 added per-attempt quality, stable device identity checks, cancellation of stale HID and motor work, explicit confirmation, capability gates and versioned reports. Ten focused reliability checks passed after removing a rendering dependency. Further checks cover reconnect, mismatched HID products and insufficient analog evidence.
- M03 added a live 2D fallback and keyboard-accessible recovery. Chrome exercised blocked model loading, retry, forced context loss, unsupported Gamepad and WebGL, and session continuity. The blocked model deliberately produces a loader error. The test checks for unexpected page errors separately.
- M04 batched stationary trim and segmented gauges, reused decoded rigs, captured the same four studio panels in a single cube map, removed the unused Drei dependency and limited depth of field to active close-ups. Sustained low FPS lowers render resolution, particle count and post-processing. Six healthy sampling windows restore one quality level. Input rules stay constant. The quality and layout checks passed.
- M05 added a pinned Node version, clean lockfile installation, ESLint, Prettier, reviewable static headers, browser automation and GitHub Actions. Local lint, formatting, strict type checking, 8 unit checks, 27 integration checks and the production build passed. Chrome completed the full DualSense desktop and Xbox phone-sized demos, report downloads, restart and the recovery suite with global security headers. Screenshots were inspected for the intro, Xbox connection and results, and 320 px fallback. The hosted CI job has not run.

### Local production preview measurements

Headless Chrome 159.0.8154.113 on Apple M5 using ANGLE Metal at 1280 × 800, device scale 2. One baseline and one optimized local run with the same sampling windows. The ready mark is the illuminated scene class, not full intro completion. Startup timing includes local browser, shader and filesystem cache effects. The optimized preview also applies the proposed global headers. The profile preceded a final spacing correction confined to the 2D controls. After that change the build, lint, formatting, type check, all 35 automated checks and the focused browser recovery suite passed, including both layouts at 320 px.

| Metric | Before | After |
| --- | ---: | ---: |
| Scene ready | 2,801 ms | 845 ms |
| Resource transfer through ready | 3,071,994 B | 3,056,217 B |
| Main JS, minified | 246,655 B | 255,550 B |
| Lazy 3D JS, minified | 1,230,442 B | 1,174,677 B |
| Drawing buffer width | 2,112 px | 1,920 px |
| Intro FPS | 57.6 | 60.0 |
| Connection FPS | 60.0 | 60.0 |
| Face close-up FPS | 58.3 | 60.0 |
| Median connection draws per frame | 154 | 74 |
| Median close-up draws per frame | 144 | 78 |
| Frame interval p95 | 17 ms | 17 ms |
| FPS over three Xbox/DualSense round trips | 59.4 / 60 / 60 | 60 / 60 / 60 |
| Approximate JS heap after each pair | 27 / 30 / 29 MB | 29 / 34 / 32 MB |
| Approximate close-up JS heap | 35 MB | 34 MB |

Vite still flags the lazy 3D chunk at 334.58 kB gzip. The short switching run ended 3 MB higher than the baseline. GC timing and GPU memory were not controlled. This is insufficient to rule out long-session growth. Frame pacing on low-end phones, other browsers and real networks remains unverified.

### Release gate

- Clean installation with lifecycle scripts disabled succeeded. The original tooling audit flagged three findings including two critical. Upgrading Vitest to 5.1.2 yielded zero known vulnerabilities in the clean npm audit. The installed dependency tree reported no problems.
- All 213 lockfile package entries excluding the root supplied license metadata, including 31 runtime entries. Vite emits THIRD-PARTY-NOTICES.md. Check GSAP terms and attribution coverage before release. Some packages provide only a license identifier or link in the generated file.
- Chrome reported zero gamepads and macOS inventory exposed no matching controllers. DualSense USB, DualSense Bluetooth, Xbox USB and Xbox Bluetooth remain unverified. Simulations and synthetic packets cannot establish motor behavior, reserved button exposure, identity or sensor accuracy.
- Hold release for physical checks, staging HTTPS and cache validation, cross-browser and lower-powered device testing, and human review. No commit, push or deployment was performed.
