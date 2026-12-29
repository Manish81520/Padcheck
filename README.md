# PadCheck

Open **blender/PadCheck.blend** in Blender 5.2. The saved view is the studio pose at frame 96. Start playback at frame 1 to see the camera and lighting reveal, then the mechanical demonstration through frame 204. Use F12 for the Cycles image. Two original studio views are in **blender/renders**.

## Run locally

With Node 22.12+ and npm, run `npm ci`, then `npm run dev -- --host 127.0.0.1`. For deployment, run `npm run build` and serve **dist** at the web root using HTTPS or localhost. Assets, measurements, sounds and the report stay local. The 3D view requires WebGL 2.

Choose **Try demo mode** to test the flow using Space or on-screen controls. Use Escape to exit a test. Demo input never becomes a device measurement. Audio starts muted. Reduced motion follows the operating system at launch.

For a physical run, connect a controller and press a button to make it visible. Only standard Gamepad mappings are accepted. If several devices appear, choose one. The browser or OS may reserve Home or hide touchpad presses. Skip unavailable controls. A skipped required step prevents a whole category from passing. Disconnecting ends the current run.

## Results and limits

The JSON report contains browser readings and estimates. The browser or driver may already filter the values. The app applies no dead zone to drift data. A ten-second sample yields center coordinates, mean radius, peak radius, axis standard deviations and radial standard deviation. The default attention thresholds are 0.065 mean, 0.12 peak or 0.028 axis noise. These are adjustable heuristics in src/diagnostics/analyzers.ts, not manufacturer tolerances.

Stick completion requires 22 of 24 sectors at radius 0.76 or greater. Triggers must reach 0.95 and return to 0.06. Release deviation needs at least two completed cycles. Only a user response confirms a vibration test. The six patterns use standard dual rumble. No custom HID output packets, adaptive resistance or lightbar writes are sent.

Motion is experimental and opt-in for one standard DualSense over USB using read-only WebHID. Only full 63-byte payloads for report 1 are accepted. Orientation is a relative estimate and requires physical validation. The reader decodes touch contacts and a battery code, without claiming a touch-surface test or calibrated battery percentage. Reports and feature flags follow the [Linux PlayStation driver](https://github.com/torvalds/linux/blob/master/drivers/hid/hid-playstation.c). Front proportions were checked against a [DualSense product photograph](https://www.canex.ca/fr/ps5-dualsense-controller-white-711719574293). The project contains original geometry and a custom home icon. The requested cinematic reference image was unavailable.

## Verification

Use `npm test` for deterministic tests and `npm run build` for strict type checking and bundling. For Playwright, install Chromium with `npx playwright install chromium`, start the app, then run `PADCHECK_URL=http://127.0.0.1:5173 npm run qa` with the actual server address. Captures go to tests/shots. The bundled runner needs permission to launch Chromium.

## Source

The Blender scripts are reproducible construction tools. Run build.py only in a saved, dedicated PadCheck.blend named scene PadCheck, with the directory structure preserved. It replaces the generated product collection and exports the GLB. Run showcase.py afterward to add the Blender light and mechanical animation. The web scene drives the GLB pivots directly. Geometry uses studio units. This is a visual model, not a dimensionally verified CAD file.

## DualSense and Xbox

Use the selector above the model to change the demo layout. The Xbox shell represents the Series X|S wireless controller. Xbox One, 360 and compatible standard XInput pads use that visual layout for shared controls. The two projects are **blender/PadCheck.blend** and **blender/PadCheck-Xbox.blend**. Start with either file at frame 96. Model proportions are visual estimates, with the original black and gold art direction on both.

A single recognized device starts automatically. With multiple controllers, choose the device by its browser name. Choosing another device starts a fresh run. If a browser conceals the identity, choose the layout first and select the connected device. Nonstandard mappings are flagged and excluded. OS-reserved inputs may still require Skip. The optional eighteenth slot is interpreted as Share or Touchpad click only for a recognized family. This is browser-dependent. Guide/Home may be intercepted. Xbox skips the DualSense-only motion path. Standard dual rumble requires a browser vibration actuator and user initiation.

The shared engine reads the [W3C standard mapping](https://www.w3.org/TR/gamepad/#remapping) using one profile per layout. The extra Xbox Share slot follows [Chromium's macOS Series controller mapping](https://github.com/chromium/chromium/blob/main/device/gamepad/gamepad_standard_mappings_mac.mm). The Xbox silhouette was checked against [Microsoft's product imagery](https://www.xbox.com/en-US/consoles/help-me-choose).

To regenerate, use the correct source project and run blender/scripts/build.py for DualSense or blender/scripts/xbox.py for Xbox via Python runpy.run_path with the absolute script path. Run showcase.py afterward. Back up hand edits before rebuilding. Both use the same geometry and studio helpers. Run `npm run pack:models` on the Blender exports, then `npm run build`. Each compressed GLB needs an EXT_meshopt_compression decoder. The site loads the selected model on demand. The packing script verifies the decoded attributes and triangle winding.
