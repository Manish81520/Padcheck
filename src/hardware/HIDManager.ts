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
type Packet = { reportId: number; data: DataView };
interface Device {
  vendorId: number;
  productId: number;
  opened: boolean;
  open(): Promise<void>;
  close(): Promise<void>;
  addEventListener(event: "inputreport", fn: (e: Packet) => void): void;
  removeEventListener(event: "inputreport", fn: (e: Packet) => void): void;
}
interface HID {
  requestDevice(options: {
    filters: { vendorId: number; productId: number }[];
  }): Promise<Device[]>;
}
export function createMotion() {
  let generation = 0;
  let pending = Promise.resolve();
  const motion = {
    angles: [0, 0],
    time: 0,
    packets: 0,
    last: undefined as ReturnType<typeof readUSB>,
  };
  let device: Device | undefined;
  let listener: ((e: Packet) => void) | undefined;
  function input(e: { reportId: number; data: DataView }) {
    const r = readUSB(e.reportId, e.data);
    if (!r) return;
    const [x, y, z] = r.accel,
      n = Math.hypot(x, y, z);
    if (n < 1000) return;
    const now = performance.now(),
      dt = Math.min(0.04, (now - motion.time) / 1000);
    motion.time = now;
    motion.packets++;
    motion.last = r;
    const a = [
      Math.atan2(-x, Math.hypot(y, z)),
      Math.atan2(z, Math.hypot(x, y)),
    ];
    for (let i = 0; i < 2; i++) {
      const rate = r.gyro[i ? 0 : 2] / 1024;
      const k = 1 - Math.exp(-dt * 16);
      motion.angles[i] = (motion.angles[i] + rate * dt) * (1 - k) + a[i] * k;
    }
  }

  function closeMotion() {
    generation++;
    motion.time = 0;
    motion.last = undefined;
    motion.angles = [0, 0];
    motion.packets = 0;
    const current = device;
    if (current && listener) {
      current.removeEventListener("inputreport", listener);
      pending = pending.then(() => current.close()).catch(() => {});
    }
    device = undefined;
    listener = undefined;
  }
  async function openMotion() {
    const hid = (navigator as Navigator & { hid?: HID }).hid;
    if (!hid) return false;
    closeMotion();
    const attempt = generation;
    const filter = { vendorId: 0x054c, productId: 0x0ce6 };
    try {
      const [selected] = await hid.requestDevice({ filters: [filter] });
      if (
        attempt !== generation ||
        !selected ||
        selected.vendorId !== filter.vendorId ||
        selected.productId !== filter.productId
      )
        return false;
      // Serialize handle changes even when the same device is chosen again mid-open.
      const opening = pending.then(async () => {
        if (attempt !== generation || selected.opened) return;
        await selected.open();
        if (attempt !== generation) {
          await selected.close();
          return;
        }
        listener = (e) => {
          if (attempt === generation) input(e);
        };
        device = selected;
        selected.addEventListener("inputreport", listener);
      });
      pending = opening.catch(() => {});
      await opening;
      return generation === attempt && device === selected;
    } catch {
      return false;
    }
  }
  return { motion, openMotion, closeMotion };
}
