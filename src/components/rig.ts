import * as T from "three";
import { layouts, type Layout } from "../hardware/layouts";
import { raw } from "../store/session";
const rigs = new WeakMap<T.Group, ReturnType<typeof createRig>>();
export function bindRig(scene: T.Group, layout: Layout) {
  let rig = rigs.get(scene);
  if (!rig) {
    rig = createRig(scene, layout);
    rigs.set(scene, rig);
  }
  return rig;
}
function createRig(scene: T.Group, layout: Layout) {
  const { names, lights } = layouts[layout];
  const dish = scene.getObjectByName("DPad_Dish");
  const controls = names.map((name) => {
    const ob = scene.getObjectByName(name)!;
    if (ob instanceof T.Mesh) ob.material = ob.material.clone();
    const loc = ob.position.clone();
    const anchor = (dish && ob.parent === dish ? dish.position : loc).clone();
    return { ob, loc, anchor, k: 0, v: 0 };
  });
  const leds = lights.map((name) => {
    const mesh = scene.getObjectByName(name) as T.Mesh;
    return (mesh.material = (mesh.material as T.MeshStandardMaterial).clone());
  });
  function midpoint(i: number) {
    return controls[i].anchor.clone().lerp(controls[i + 1].anchor, 0.5);
  }
  const drift = midpoint(10),
    both = midpoint(6);
  both.y -= 0.98;
  const directions = [
    [0, 0, -1],
    [0, 0, 1],
    [-1, 0, 0],
    [1, 0, 0],
  ];
  const targets = controls.map(({ anchor }, i) => {
    const p = anchor.clone();
    if (i === 6 || i === 7) p.y -= 0.98;
    if (dish && i >= 12 && i <= 15)
      p.add(new T.Vector3(...directions[i - 12]).multiplyScalar(0.88));
    return p;
  });
  function update(dt: number, focus: number, breathe: number) {
    controls.forEach((b, i) => {
      const { ob, loc } = b;
      const v = raw.keys[i] || 0;
      // Integrate at small intervals to keep button travel stable across frame rates.
      for (let t = dt; t > 0; t -= 1 / 120) {
        const h = Math.min(t, 1 / 120);
        b.v += ((v - b.k) * 1000 - 54 * b.v) * h;
        b.k += b.v * h;
      }
      const sector = dish && ob.parent === dish;
      ob.position.y = loc.y - (sector ? 0 : b.k * 0.15);
      if (ob instanceof T.Mesh) {
        ob.material.emissive.setRGB(1, 0.42, 0.04);
        ob.material.emissiveIntensity =
          (focus === i ? 0.043 * breathe : 0) + b.k * 0.57;
      }
      if (i === 6 || i === 7) {
        ob.rotation.x = -T.MathUtils.clamp(b.k, 0, 1) * 0.44;
        ob.position.y = loc.y;
      }
      if (i === 10 || i === 11) {
        ob.rotation.z = T.MathUtils.damp(
          ob.rotation.z,
          -(raw.axes[(i - 10) * 2] || 0) * 0.43,
          26,
          dt,
        );
        ob.rotation.x = T.MathUtils.damp(
          ob.rotation.x,
          (raw.axes[(i - 10) * 2 + 1] || 0) * 0.43,
          26,
          dt,
        );
      }
      if (i === 4 || i === 5) {
        ob.position.z = loc.z + b.k * 0.16;
        ob.position.y = loc.y;
      }
    });
    if (dish) {
      dish.rotation.x = (controls[13].k - controls[12].k) * 0.122;
      dish.rotation.z = (controls[14].k - controls[15].k) * 0.122;
    }
  }
  return { targets, drift, both, leds, update, layout };
}
export type Rig = ReturnType<typeof createRig>;
