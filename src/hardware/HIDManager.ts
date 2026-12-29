// Read-only USB 0x01 common report, excluding report ID. See Linux hid-playstation.c.
export function readUSB(reportId: number, d: DataView) {
  if (reportId !== 1 || d.byteLength !== 63) return;
  const v = (offset: number) =>
    [0, 2, 4].map((k) => d.getInt16(offset + k, true));
  const accel = v(21),
    gyro = v(15),
    contacts = [];
  for (const i of [32, 36])
    if (!(d.getUint8(i) & 128))
      contacts.push([
        d.getUint8(i + 1) | ((d.getUint8(i + 2) & 15) << 8),
        (d.getUint8(i + 2) >> 4) | (d.getUint8(i + 3) << 4),
      ]);
  return {
    gyro,
    accel,
    contacts,
    batteryLevelCode: d.getUint8(52) & 15,
    mute: !!(d.getUint8(9) & 4),
  };
}
export const motion = {
  angles: [0, 0],
  time: 0,
  last: undefined as ReturnType<typeof readUSB>,
};
let device: any;
function input(e: { reportId: number; data: DataView }) {
  const r = readUSB(e.reportId, e.data);
  if (!r) return;
  const [x, y, z] = r.accel,
    n = Math.hypot(x, y, z);
  if (n < 1000) return;
  const now = performance.now(),
    dt = Math.min(0.04, (now - motion.time) / 1000);
  motion.time = now;
  motion.last = r;
  const a = [Math.atan2(-x, Math.hypot(y, z)), Math.atan2(z, Math.hypot(x, y))];
  for (let i = 0; i < 2; i++) {
    const rate = r.gyro[i ? 0 : 2] / 1024;
    const k = 1 - Math.exp(-dt * 16);
    motion.angles[i] = (motion.angles[i] + rate * dt) * (1 - k) + a[i] * k;
  }
}
export function closeMotion() {
  motion.time = 0;
  motion.last = undefined;
  motion.angles = [0, 0];
  if (device) {
    device.removeEventListener("inputreport", input);
    device.close().catch(() => {});
    device = null;
  }
}
export async function openMotion() {
  const hid = (navigator as any).hid;
  if (!hid) return false;
  try {
    const [d] = await hid.requestDevice({
      filters: [{ vendorId: 0x054c, productId: 0x0ce6 }],
    });
    if (!d) return false;
    await d.open();
    device = d;
    device.addEventListener("inputreport", input);
    return true;
  } catch {
    return false;
  }
}
