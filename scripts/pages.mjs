export const home = {
  title: "Gamepad X-Ray — PS5 and Xbox controller tester",
  description:
    "Check buttons, stick drift, triggers and vibration in your browser. Connect a PS5 DualSense or Xbox gamepad, or try a simulated test without hardware.",
  body: `<aside id="guides" class="reading" aria-label="Testing guides" tabindex="-1">
 <h2>How to test a gamepad</h2>
 <p>Connect by USB or Bluetooth, open the tester in a secure browser window and press a controller button. Follow the highlighted prompts. Each gold arc points toward the corresponding face button’s position. The prompt names the button on your physical controller. Release each button fully before moving on. The 2D view uses the same readings as the 3D view.</p>
 <nav aria-label="Controller guides">
 <a href="/ps5-controller-test">Test a PS5 DualSense</a>
 <a href="/xbox-controller-test">Test an Xbox controller</a>
 <a href="/stick-drift-test">Measure stick drift</a>
 </nav>
 <h2>Compatibility</h2>
 <p>The tester needs a standard mapping from the browser’s Gamepad API. Chrome on macOS has been tested with simulated inputs. Support on mobile, Safari, Firefox and Edge depends on the browser, driver and device. Rumble and USB motion have additional requirements.</p>
 <a href="#root">Back to the tester ↑</a>
 </aside>`,
};
export const pages = {
  faq: {
    title: "Frequently asked questions",
    description:
      "Find answers about connecting a gamepad, trying demo mode, skipped controls and saving your Gamepad X-Ray test results.",
    body: `<h2>Why is my controller missing?</h2>
 <p>Keep this tab active. Press a face button, check the system’s controller list and try a USB data cable. A charging cable can power a controller without sending input. If the browser reports a nonstandard mapping, try another browser.</p>
 <h2>Can I use the tester without a controller?</h2>
 <p>Choose Try demo mode. Space or a tap on the indicated control simulates input. Demo reports contain no hardware measurements. Escape exits a run.</p>
 <h2>Does a skipped control mean it failed?</h2>
 <p>No. A missing input can reflect an operating system shortcut or a browser limitation. Review the detailed report for incomplete steps before drawing conclusions. Results are estimates and cannot certify a repair.</p>
 <h2>Where do my results go?</h2>
 <p>Readings stay in this tab. Download the JSON report before leaving if you want a copy. See the <a href="/privacy">Privacy Policy</a> for details. Check the device name and timestamps before sharing it.</p>`,
  },
  "ps5-controller-test": {
    title: "PS5 DualSense controller test",
    description:
      "Check DualSense buttons, D-pad, sticks and L2/R2 over USB or Bluetooth. Learn when touchpad clicks, rumble and USB motion are available.",
    body: `<h2>Start with a single DualSense</h2>
 <p>Connect with a USB data cable or pair in Bluetooth settings. Return to the <a href="/">gamepad tester</a> and press Cross. If the browser hides the device name, select PS5 DualSense before choosing the device. A recognized controller can start automatically.</p>
 <h2>Check each input in isolation</h2>
 <ol><li>Press and release Cross, Circle, Triangle and Square when prompted. For the D-pad, press each outer edge directly. A diagonal can activate two directions.</li>
 <li>Click each stick straight down for L3 and R3. During the rotation prompts, trace the outside of each gate slowly. Put the pad down for the <a href="/stick-drift-test">center measurement</a>.</li>
 <li>Start with L2 and R2 released. Squeeze progressively to full travel, then ease back to rest. Repeat together when asked. A digital jump can prevent the tester from seeing intermediate values.</li></ol>
 <h2>What about the touchpad and motion?</h2>
 <p>A touchpad click is available only if the browser exposes that button. It cannot establish touch-surface accuracy. The system may reserve the PS button. Skip controls the browser cannot see.</p>
 <p>For optional tilt, disconnect other pads and use USB in a browser with WebHID. Select only your DualSense in the permission prompt. Follow the left, right, forward and back prompts, then return to center. The angle is relative. You can decline permission and keep the standard results.</p>
 <p>Vibration uses ordinary dual rumble when available. This check cannot assess adaptive trigger resistance or every haptic effect used by a PS5 game.</p>`,
  },
  "xbox-controller-test": {
    title: "Xbox controller test for Series, One and 360",
    description:
      "Check Xbox buttons, stick travel, LT and RT response and dual rumble. Troubleshoot missing Guide or Share inputs and connection issues.",
    body: `<h2>Choose a connection the system recognizes</h2>
 <p>Use USB or pair a Bluetooth-capable model in system settings. Older controllers may require a compatible receiver or driver. Check that the OS sees the gamepad before opening the <a href="/">controller tester</a>. Press A to wake it.</p>
 <p>The Series X|S illustration also represents shared controls on Xbox One and 360 pads with standard mappings. Choose Xbox if the name is hidden. With multiple devices, select the correct one before testing. Switching devices starts a new run.</p>
 <h2>Read the prompts</h2>
 <ol><li>Press A, B, Y and X as indicated, releasing fully between presses. Check the four D-pad directions separately even on a circular pad. Test LB and RB independently.</li>
 <li>Click the offset sticks without pushing sideways. Sweep both rims one at a time. If a game moves by itself, compare the <a href="/stick-drift-test">resting stick readings</a> across two runs.</li>
 <li>Move LT and RT slowly from rest to full travel and back. On the combined step, check whether one trigger releases when the other is squeezed. Repeat over USB to help isolate a driver or connection issue.</li></ol>
 <h2>Guide, Share and vibration</h2>
 <p>Guide can open a system overlay. Share depends on the model and browser mapping. Skip a reserved button if necessary. Xbox runs omit DualSense motion.</p>
 <p>For vibration, run each pattern while holding the controller and confirm what you feel. A browser without a usable actuator cannot establish whether the motors work. Standard rumble does not check individual trigger motors.</p>`,
  },
  "stick-drift-test": {
    title: "Stick drift test and how to read the results",
    description:
      "Measure analog stick movement at rest. Interpret center offset, mean radius, peak movement and axis noise from a ten-second browser sample.",
    body: `<p>Stick drift is movement reported while your thumb is off the stick. A character that walks slowly in one direction may reflect a persistent offset. A brief camera twitch can instead be a single spike.</p>
 <h2>Collect a repeatable sample</h2>
 <ol><li>Start a physical run in the <a href="/">tester</a>. Use the same connection and browser for comparisons. Complete the button and stick rotation steps first.</li>
 <li>Place the controller on a stable surface and release both sticks. After 1.45 seconds to settle, the tester observes ten seconds of rest. Keep the tab visible.</li>
 <li>Review each stick in the detailed report. Repeat after releasing from the opposite direction. Compare two or three runs before deciding whether the symptom repeats.</li></ol>
 <h2>What the numbers mean</h2>
 <p>Each reported axis ranges from −1 to 1. Radius is the distance from zero for a sample, √(x² + y²). Center offset is the distance of the average position from zero. Opposing movements can cancel in that average while the mean radius stays high.</p>
 <p>Any one of these readings flags the stick for attention.</p>
 <ul><li><strong>Mean radius above 0.065</strong> indicates sustained movement away from zero.</li>
 <li><strong>Peak radius above 0.12</strong> catches even a brief excursion.</li>
 <li><strong>Standard deviation above 0.028 on either axis</strong> flags variation around that axis’s mean.</li></ul>
 <p>For example, a steady x of 0.08 with y near zero can trigger the mean check even with little noise. A single 0.14 excursion can trigger only the peak check. Repeat it hands-free to rule out accidental contact.</p>
 <h2>Can the test prove a stick is worn?</h2>
 <p>No. These are screening thresholds. The app adds no dead zone, but a driver may filter readings and games use different dead zones. At least 100 browser polls are required. A gap over 250 ms interrupts sampling. Several polls may reflect one device update.</p>
 <p>Range is separate. The rotation check needs 22 of 24 directions at radius 0.76 or more. A stick can pass that check and still drift. See the <a href="/ps5-controller-test">DualSense</a> or <a href="/xbox-controller-test">Xbox</a> guide for connection checks.</p>`,
  },
};
