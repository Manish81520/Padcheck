const draft =
  "<p><strong>Draft for human and legal review before publication.</strong></p>";
export const policies = {
  terms: {
    title: "Terms and Conditions",
    description:
      "Terms for using Gamepad X-Ray, including acceptable use, diagnostic limitations, intellectual property and third-party licenses.",
    body: `${draft}
 <h2>Using the tester</h2>
 <p>These terms apply to your use of the Gamepad X-Ray website, controller tester and guides. If you disagree, please do not use the service. See the <a href="/privacy">Privacy Policy</a> for how the tester handles readings and reports.</p>
 <p>Test only devices you own or have permission to use. Use the service lawfully. Do not disrupt availability, interfere with other users, bypass device permission controls or present simulated results as physical measurements.</p>
 <h2>Diagnostic limits and safe use</h2>
 <p>The tester provides information for troubleshooting. Browser support, system shortcuts, filtering, connection quality and sampling delays can affect a result. Demo mode simulates a session. An incomplete or unsupported check leaves the condition of that control unresolved.</p>
 <p>Results do not certify safety, fitness for a purpose, warranty eligibility or the need for a repair. Confirm important findings independently before buying, selling or servicing a controller. Follow manufacturer instructions. Skip vibration or motion if uncomfortable and stop if the controller behaves unexpectedly.</p>
 <h2>Ownership and attribution</h2>
 <p>Rights in the site, text, software, controller illustrations, 3D models and branding remain with their respective owners. You may use the tester and save and share your own reports. No rights to redistribute the site or its assets are granted beyond applicable law and the licenses that accompany them.</p>
 <p>PlayStation, PS5 and DualSense are Sony marks. Xbox is a Microsoft mark. The names identify compatible device families. Gamepad X-Ray is independent and has no sponsorship, endorsement or affiliation with Sony or Microsoft.</p>
 <p>The tester uses React, Three.js, React Three Fiber, postprocessing, Zustand, meshoptimizer by Arseny Kapoulkine, Exo 2 by the Exo 2 Project Authors under the SIL Open Font License and GSAP by Webflow under its <a href="https://gsap.com/community/standard-license/">Standard License</a>. See the <a href="/THIRD-PARTY-NOTICES.md">bundled notices and license texts</a>. Their terms govern those components.</p>
 <h2>Availability and liability</h2>
 <p>The service may change or be unavailable. To the extent permitted by law, it is provided as available without warranties of uninterrupted access, accuracy or suitability. To that same extent, the operator excludes liability for indirect or consequential loss resulting from use, interruption or reliance on results, including loss of unsaved reports.</p>
 <p>Nothing in these terms limits non-waivable consumer rights or excludes liability where the law forbids it. Review the terms when returning for changes.</p>`,
  },
  privacy: {
    title: "Privacy Policy",
    description:
      "How Gamepad X-Ray processes controller input locally, what USB permissions allow, what reports contain and what the hosting provider receives.",
    body: `${draft}
 <h2>What the tester reads</h2>
 <p>The tester uses the browser’s Gamepad API to detect connected controllers and read a browser-supplied device name or identifier, mapping, button and axis values, timing and capabilities. A browser may expose a device after you press a button without a separate prompt. A recognized pad can start a test automatically.</p>
 <p>These readings support live feedback, diagnostic checks and report generation in the tab. The application does not upload readings or reports. Demo mode uses simulated input for its results. The static guides and policies do not request device access.</p>
 <h2>Optional device access</h2>
 <p>Requested vibration patterns use the browser’s rumble interface. For optional DualSense motion over USB, you initiate a WebHID chooser. The reader processes supported reports locally, including acceleration, rotation, touch contacts and a battery code. It sends no HID output reports.</p>
 <p>You can skip this step, decline the prompt, disconnect the controller or close the tab. Your browser may remember a device grant. To remove it, open site permissions in your browser and revoke HID device access.</p>
 <h2>Session lifetime and downloads</h2>
 <p>Diagnostics are held in page memory. The app does not save a test history to browser storage. Closing the tab ends the active session. Browser history, restored tabs and downloaded files are controlled by your browser and device.</p>
 <p>If you download a JSON report, it can include the device identifier, capabilities, timestamps, measurements, thresholds and confirmations. It stays wherever you save it, which may include a synced folder. Review it before sharing and delete unwanted copies from your device and any backups you control.</p>
 <h2>Hosting and external services</h2>
 <p>Like any website, delivery requires network requests. Render and its delivery infrastructure can receive an IP address, browser information, requested paths, request times and response details to deliver and secure the site. Paths can reveal which model or guide was requested. Browsers may cache the site’s assets.</p>
 <p>Infrastructure providers may keep operational or security logs under their own policies. The tester does not configure a log retention period. See <a href="https://render.com/privacy">Render’s privacy policy</a>. Third-party links open sites with their own practices.</p>
 <p>The app sets no cookies and includes no ads, analytics or tracking pixels. Fonts, scripts and controller assets are served from the site. There is no sign-in or report submission form.</p>`,
  },
};
