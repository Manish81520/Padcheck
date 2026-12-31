import { it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { layouts, identify, type Layout } from "../../src/domain/layouts";
import { sample } from "../../src/hardware/GamepadManager";
import { createHaptics } from "../../src/hardware/HapticManager";
vi.stubGlobal("matchMedia", () => ({ matches: false }));
vi.stubGlobal("document", { hidden: false });
const { state, set, raw } = await import("../../src/app/session");
const {
  connect,
  start,
  tick,
  selectLayout,
  choose,
  skip,
  report,
  preview,
  finishVibration,
  exitTest,
} = await import("../../src/app/session");
const { bindRig } = await import("../../src/rendering/rig");
const pad = (id: string, index = 0, n = 18) =>
  ({
    id,
    index,
    connected: true,
    mapping: "standard",
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: n }, () => ({ value: 0, pressed: false })),
  }) as unknown as Gamepad;
let devices: Gamepad[] = [];
let t = 1000;
function frame(ms = 20) {
  tick((t += ms));
}
beforeEach(() => {
  devices = [];
  vi.stubGlobal("navigator", {
    userAgent: "vitest",
    getGamepads: () => devices,
  });
  vi.spyOn(performance, "now").mockImplementation(() => t);
  set({ ready: true });
  connect();
  frame();
});
afterEach(() => {
  exitTest();
  vi.restoreAllMocks();
});
it("recognizes standard device strings without treating every Sony controller as DualSense", () => {
  expect(
    identify(
      "Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)",
    ),
  ).toBe("dualsense");
  expect(identify("045e-0b13-Microsoft Controller")).toBe("xbox");
  expect(identify("Xbox 360 Controller (XInput STANDARD GAMEPAD)")).toBe(
    "xbox",
  );
  expect(identify("Wireless Controller (054c-09cc)")).toBeUndefined();
});
it("hot-plug, exit, device switch and unknown mapping handling", () => {
  const x = pad("Xbox Wireless Controller", 2),
    ds = pad("DualSense");
  devices = [x];
  frame(800);
  expect(state().title).toBe("Press A to begin");
  exitTest();
  frame(900);
  expect(state().stage).toBe("connect");
  devices = [x, ds];
  frame();
  choose(1);
  expect(state().title).toBe("Press Cross to begin");
  choose(0);
  expect(state().selected).toBe(2);
  devices = [ds];
  frame();
  expect(state().stage).toBe("connect");
  devices = [{ ...ds, mapping: "" } as Gamepad];
  frame(1400);
  expect(state().blocked).toBe(true);
  expect(state().pads).toHaveLength(0);
  devices = [pad("Wireless Controller")];
  frame(800);
  expect(state().stage).toBe("connect");
  selectLayout("xbox");
  choose(0);
  expect(state().layout).toBe("xbox");
});
for (const key of ["dualsense", "xbox"] as Layout[]) {
  const xbox = key === "xbox",
    profile = layouts[key];
  it(
    key +
      " GLB contains all anchors and drives simultaneous controls from browser data",
    async () => {
      const bytes = readFileSync("public/models/" + key + ".glb");
      const g = JSON.parse(
        bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString(),
      );
      expect(g.extensionsRequired).toContain("EXT_meshopt_compression");
      const nodeNames = g.nodes.map((node: { name: string }) => node.name);
      expect(nodeNames).not.toContainEqual(
        expect.stringMatching(/Nexus mark|inlay/i),
      );
      expect(
        nodeNames.filter((name: string) => name.startsWith("Position arc")),
      ).toHaveLength(4);
      expect(nodeNames).toContain("Home crest");
      expect(profile.prompts[16]).toBe(xbox ? "Guide" : "Home");
      // Exercise the shipped geometry, normals, material assignments and
      // hierarchy. Browser QA covers image decoding with real WebGL textures.
      const { scene } = await new GLTFLoader()
        .setMeshoptDecoder(MeshoptDecoder)
        .register(() => ({
          name: "test-images",
          loadTexture: async () => new T.Texture(),
        }))
        .parseAsync(new Uint8Array(bytes).buffer, "");
      const shell = scene.getObjectByName("Shell_Front") as T.Mesh<
        T.BufferGeometry,
        T.MeshStandardMaterial
      >;
      expect(shell.material.aoMap?.channel).toBe(1);
      expect(shell.geometry.hasAttribute("uv1")).toBe(true);
      expect(shell.material.normalMap).toBeTruthy();
      const a = new T.Vector3(),
        b = new T.Vector3(),
        c = new T.Vector3();
      scene.traverse((object) => {
        if (!(object instanceof T.Mesh)) return;
        const {
          index,
          attributes: { position, normal },
        } = object.geometry;
        for (let i = 0; i < normal.count; i++) {
          if (
            !(Math.abs(a.fromBufferAttribute(normal, i).length() - 1) < 0.001)
          )
            throw Error("Invalid normal on " + object.name);
        }
        for (let i = 0; i < index.count; i += 3) {
          a.fromBufferAttribute(position, index.getX(i));
          b.fromBufferAttribute(position, index.getX(i + 1));
          c.fromBufferAttribute(position, index.getX(i + 2));
          if (!(b.sub(a).cross(c.sub(a)).lengthSq() > 0))
            throw Error("Collapsed triangle on " + object.name);
        }
      });
      const rig = bindRig(scene, key);
      expect(rig.targets).toHaveLength(18);
      expect(Math.abs(rig.targets[10].z - rig.targets[11].z) > 1).toBe(xbox);
      // Ray hits on batched glyphs must still resolve to the moving cap.
      scene.updateMatrixWorld(true);
      for (const i of [0, 1, 2, 3, 10, 11, 12, 13, 14, 15, 16]) {
        const target = rig.targets[i];
        const ray = new T.Raycaster(
          new T.Vector3(target.x, 6, target.z),
          new T.Vector3(0, -1, 0),
        );
        let hit: T.Object3D | null = ray.intersectObject(scene)[0]?.object;
        while (hit && !profile.names.includes(hit.name)) hit = hit.parent;
        expect(hit?.name).toBe(profile.names[i]);
      }
      const p = pad(profile.title);
      for (const [k, v] of [
        [0, 1],
        [4, 1],
        [6, 0.43],
        [7, 0.82],
        [12, 1],
        [17, 1],
      ])
        Object.assign(p.buttons[k], { value: v, pressed: v > 0.5 });
      Object.assign(p, { axes: [0.45, -0.78, -0.33, 0.55] });
      Object.assign(raw, sample(p));
      const get = (k: number) => scene.getObjectByName(profile.names[k])!;
      for (let i = 0; i < 30; i++) rig.update(1 / 60, 0, 0.5);
      expect(get(0).position.y).toBeCloseTo(rig.targets[0].y - 0.15, 3);
      expect(get(4).position.z).toBeCloseTo(rig.targets[4].z + 0.16, 3);
      expect(get(6).rotation.x).toBeCloseTo(-0.43 * 0.44, 3);
      expect(get(7).rotation.x).toBeCloseTo(-0.82 * 0.44, 3);
      expect(get(10).rotation.x).toBeLessThan(0);
      expect(get(11).rotation.z).toBeGreaterThan(0);
      expect(get(17).position.y).toBeLessThan(rig.targets[17].y);
      if (xbox) expect(get(12).parent!.rotation.x).toBeLessThan(0);
      Object.assign(raw, sample(pad(profile.title)));
      for (let i = 0; i < 30; i++) rig.update(1 / 60, -1, 0);
      expect(get(6).rotation.x).toBeCloseTo(0, 4);
    },
  );
  it(
    key + " uses the right sequence, skipping unexposed controls and vibration",
    () => {
      const p = pad(profile.title, 0, 16);
      devices = [p];
      start(p);
      const seen = [];
      while (state().stage === "button") {
        seen.push(state().title);
        skip();
      }
      expect(seen.slice(0, 4)).toEqual(
        xbox
          ? ["Press A to begin", "Press B", "Press Y", "Press X"]
          : [
              "Press Cross to begin",
              "Press Circle",
              "Press Triangle",
              "Press Square",
            ],
      );
      expect(seen[8]).toBe(xbox ? "Press LB" : "Press L1");
      expect(seen.slice(-2)).toEqual(
        xbox ? ["Press Menu", "Press View"] : ["Press Options", "Press Create"],
      );
      skip();
      skip();
      skip();
      expect(state().title).toBe(
        xbox ? "Slowly squeeze LT." : "Slowly squeeze L2.",
      );
      skip();
      skip();
      skip();
      expect(state().stage).toBe("result");
      expect(report().unsupported).toContain(xbox ? "Share" : "Touchpad");
      expect(report().summary.Vibration).toBe("Unsupported");
      expect(report().summary["Motion sensors"]).toBe("Unsupported");
    },
  );
  it(key + " completes demo without physical claims", () => {
    selectLayout(key);
    start();
    for (let n = 0; n < 60 && state().stage !== "result"; n++) {
      frame();
      if (state().stage === "vibrate") finishVibration();
      else preview();
      for (let k = 0; k < 51; k++) frame(40);
    }
    expect(state().stage).toBe("result");
    expect(report().tests).toEqual({});
    expect(report().summary["Motion sensors"]).toBe(
      xbox ? "Unsupported" : "Not tested",
    );
  });
}
it("cancels the scheduled rumble when a session stops", async () => {
  const playEffect = vi.fn(async () => "complete"),
    reset = vi.fn(async () => {});
  const p = Object.assign(pad("Xbox"), {
    vibrationActuator: { playEffect, reset, effects: ["dual-rumble"] },
  });
  const { play, stop } = createHaptics();
  const pending = play(p, 0, false, () => {});
  stop();
  expect(await pending).toBe(false);
  expect(reset).toHaveBeenCalledOnce();
  expect(playEffect).not.toHaveBeenCalled();
});
it("requires explicit user confirmation after successful dual rumble", async () => {
  const { vibrate, answer, setEffect } = await import("../../src/app/session");
  const playEffect = vi.fn(async () => "complete"),
    reset = vi.fn(async () => {});
  const p = Object.assign(pad("Xbox Wireless Controller"), {
    vibrationActuator: { playEffect, reset, effects: ["dual-rumble"] },
  });
  devices = [p];
  start(p);
  for (let i = 0; i < 25 && state().stage !== "vibrate"; i++) skip();
  expect(state().stage).toBe("vibrate");
  setEffect(4);
  await vibrate();
  expect(playEffect).toHaveBeenCalledWith(
    "dual-rumble",
    expect.objectContaining({ duration: 102 }),
  );
  expect(state().phase).toBe("ask");
  expect(report().summary.Vibration).toBe("Not tested");
  answer(false);
  finishVibration();
  frame(500);
  expect(report().summary.Vibration).toBe("Failed");
  expect(report().tests.Feedback.data).toMatchObject({
    "Short impact": "Failed",
    Heartbeat: "Not tested",
  });
  expect(report().completion).toBe("Partial");
  expect(reset).toHaveBeenCalled();
});

it("rejects missing model anchors", () => {
  expect(() => bindRig(new T.Group(), "dualsense")).toThrow("Invalid anchor");
});
