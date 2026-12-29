# PadCheck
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
