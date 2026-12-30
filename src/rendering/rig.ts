import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import * as T from "three";
import { layouts, type Layout } from "../domain/layouts";
import { raw } from "../app/session";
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
  if (layout === "xbox" && !dish) throw Error("Missing Xbox D-pad");
  const controls = names.map((name) => {
    const ob = scene.getObjectByName(name);
    if (
      !ob ||
      !ob.position.toArray().every(Number.isFinite) ||
      (ob instanceof T.Mesh && !(ob.material instanceof T.MeshStandardMaterial))
    )
      throw Error("Invalid anchor " + name);
    if (ob instanceof T.Mesh) ob.material = ob.material.clone();
    const loc = ob.position.clone();
    const anchor = (dish && ob.parent === dish ? dish.position : loc).clone();
    return { ob, loc, anchor, k: 0, v: 0 };
  });
  const leds = lights.map((name) => {
    const mesh = scene.getObjectByName(name) as T.Mesh;
    if (
      !(mesh instanceof T.Mesh) ||
      !(mesh.material instanceof T.MeshStandardMaterial)
    )
      throw Error("Invalid light " + name);
    return (mesh.material = (mesh.material as T.MeshStandardMaterial).clone());
  });
  // Merge trim only within a single rigid parent. A hit on an inlay or
  // trigger rib still bubbles up to the same independently animated control.
  const root = scene.getObjectByName("Controller_Root");
  for (const parent of [root, dish, ...controls.map(({ ob }) => ob)]) {
    if (!parent || parent.children.length < 2) continue;
    const groups = new Map<T.Material, T.Mesh[]>();
    for (const o of parent.children) {
      if (
        !(o instanceof T.Mesh) ||
        o.children.length ||
        o === dish ||
        o.material.transparent ||
        names.includes(o.name) ||
        lights.includes(o.name) ||
        !["Recess", "Gunmetal", "Champagne", "Inlay"].includes(o.material.name)
      )
        continue;
      const group = groups.get(o.material) ?? [];
      group.push(o);
      groups.set(o.material, group);
    }
    for (const [material, objects] of groups) {
      if (objects.length < 2) continue;
      const parts = objects.map((o) => {
        o.updateMatrix();
        return o.geometry.clone().applyMatrix4(o.matrix);
      });
      const merged = mergeGeometries(parts);
      parts.forEach((g) => g.dispose());
      if (merged) {
        parent.remove(...objects);
        parent.add(new T.Mesh(merged, material));
      }
    }
  }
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
