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

## 2026-12-31 · Production preparation

Reviewed main at dba9b83, the working tree and [GitHub run 4](https://github.com/Manish81520/Padcheck/actions/runs/52794847732). The failed assertion waited for “Press ↑” to disappear after a fixed delay and a pointer click. The log cannot distinguish a moving target from a missed sample. The camera now advances its own GSAP tween by elapsed time, the browser regression waits for the focused D-pad before the real click and demo taps survive a late first frame. A new unit case covers the resulting press, release and reset. Hardware evidence paths are unchanged. Preserved the existing uncommitted sleep-aware timeout, wake recovery and tests.

### Local release gates

- Clean install with npm 12.2.3 and Node 26.5.1, lint, Prettier, typecheck, 13 unit and 28 integration tests passed. Both full and runtime-only npm audits reported zero known vulnerabilities. The lockfile contained 213 registry entries with integrity metadata. A limited tracked-text search for common secret patterns found no hits. This does not cover history or guarantee absence of secrets.
- Workflow actions pinned to verified release SHAs, checkout credential persistence disabled, npm pinned explicitly after the hosted log showed 11.17.0. No push or remote CI rerun. Both Render YAML documents parsed and validated locally against Render's public JSON Schema with optional format validation disabled. No Render API or deployment invoked.
- Chromium passed both 3D demo workflows, normal-motion D-pad click, report download and simulation isolation, keyboard, 320px fallback, unsupported input, synthetic switching and disconnect, blocked model, texture failure, context loss, simulated hidden/wake, deliberate 2D and retry, delayed decoding, reduced motion and cached switching. No physical controllers were present.
- Local preview checks covered no-JavaScript content and legal navigation, keyboard guide access, no-WebGL resource requests, 404s, headers, caching and MIME types. Staging omits discovery URLs and uses noindex. Production smoke builds used a reserved test origin outside the published directory to verify canonical and social links, structured data, robots and the six-entry sitemap. Vite still warns about the lazy scene chunk (about 333 kB gzip). The regular JS entry is about 84 kB gzip. No new application dependencies, model changes, analytics or database.
- Render and application settings, browser and hardware acceptance, incident response and indexing checks are in [RELEASE.md](RELEASE.md). Review drafts, operator identity, rights, contact and service-provider terms before approval. Bundled notices include the meshoptimizer decoder, GSAP header and upstream MIT attributions. Confirm maath attribution against the historical version, as its npm tarball lacks license text and the available upstream notice is newer.

### Local performance

Local Chrome 159 on Apple M5, normal motion. A 1280 × 800 DPR 2 profile measured 60 FPS and 17 ms p95 frame intervals during intro, connection, three layout round trips and diagnostic close-up. Approximate JS heap after each pair was 24, 22 and 26 MB. This short profile predates the static first-paint emblem and does not measure GPU memory or establish long-term stability.

Lighthouse 13.9.1, mobile simulation on a local production fixture. The initial tester sample scored 59 performance with 3.7 s LCP. The final build preloads the local logo, displays the cinematic emblem in initial HTML and leaves the original trail drawing intact. Final sample scores are shown below. Runs vary with machine load and simulated throttling. These figures do not predict the live CDN.

| Page | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Tester | 95 | 100 | 100 | 100 | 2.3 s | 0 | 190 ms |
| Stick drift guide | 100 | 100 | 100 | 100 | 0.8 s | 0 | 0 ms |

Separate Playwright lab, localhost without network throttling, DPR 2, desktop 1280 × 800 or emulated mobile 390 × 844 with 4× CPU slowdown. Warm means another navigation in the same browser context. Scene ready measures the first lit controller before the cinematic introduction finishes. Transfer is the sum of resource timing entries, excluding the HTML document. LCP observed the loader image.

| Profile | Scene ready | LCP | CLS | Longest sampled interaction | Resources | JS heap |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop cold | 858 ms | 92 ms | 0.0004 | 48 ms | 2486 KiB | 13 MB |
| Desktop warm | 846 ms | 60 ms | 0.0003 | 48 ms | 1 KiB | 39 MB |
| Mobile cold | 1007 ms | 148 ms | 0.0012 | 56 ms | 2486 KiB | 12 MB |
| Mobile warm | 894 ms | 88 ms | 0.0012 | 48 ms | 1 KiB | 31 MB |

Event Timing sampled demo start and Space only. Neither this proxy nor Lighthouse TBT establishes field INP. The LCP ≤2.5 s, INP ≤200 ms and CLS ≤0.1 goals need field data. Heap snapshots are sensitive to GC. Check sustained use on physical mobile devices.

**Release held.** Await human approval, legal review, real origin, protected-branch CI, staging and production edge checks, monitoring setup, indexing verification and physical USB/Bluetooth matrix. No commit, push or deployment.

## Connection screen GPU usage

The settled connection screen targets 30 FPS for ambient motion and stops continuous rendering with reduced motion or when offscreen. The intro, camera moves and diagnostics retain full-rate rendering. Intentional pauses and idle frames are excluded from adaptive quality decisions. Gamepad polling runs independently.

Chrome 159 on Apple M5 at 1280 × 800, device scale 2, before and after the change with the same profile script

- Normal idle dropped from 4,380 to 2,190 WebGL draw calls per second. Both runs used a 1,920-pixel-wide drawing buffer and 73 calls per idle frame.
- Reduced-motion idle dropped from 4,380 to zero calls per second. The intro, pointer response and diagnostic close-up measured 60 FPS in both runs.
- Both simulated controllers woke the static view and advanced on the first press and release. While static, each layout recorded 36 gamepad polls in 600 ms.
- These counts measure rendering work. Windows integrated GPU utilization and physical USB/Bluetooth behavior still need on-device verification.
