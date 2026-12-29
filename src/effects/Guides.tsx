import type { Rig } from "../components/rig";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as T from "three";
import { raw, useSession } from "../store/session";
function Gauge({ side, rig }: { side: number; rig: Rig }) {
  const { stage, focus } = useSession();
  const ref = useRef<T.Group>(null!),
    trail = useRef<T.Points>(null!);
  const trig = stage === "trigger",
    rest = stage === "drift";
  const k = side > 0 ? 1 : 0,
    count = trig ? 36 : 24;
  const positions = useMemo(() => new Float32Array(90), []);
  const shape = useMemo(
    () =>
      new T.RingGeometry(1.56, 1.61, 12, 1, 0, ((2 * Math.PI) / count) * 0.9),
    [count],
  );
  useFrame(() => {
    const active = trig
      ? focus === k + 6 || focus === -1
      : rest || focus === 10 + k;
    ref.current.visible = active;
    if (!active) return;
    ref.current.children.forEach((child, i) => {
      const bright = trig
        ? raw.keys[k + 6] * count > i
        : !!(raw.coverage & (1 << i));
      if (child instanceof T.Mesh)
        child.material.opacity = rest ? 0.34 : bright ? 1 : 0.16;
    });
    if (trig) return;
    const x = raw.axes[k * 2],
      y = raw.axes[k * 2 + 1],
      r = rest ? 5 : 1.56 / Math.max(1, Math.hypot(x, y));
    positions.copyWithin(3, 0, 87);
    positions[0] = x * r;
    positions[1] = -y * r;
    positions[2] = 0.05;
    trail.current.geometry.attributes.position.needsUpdate = true;
  });
  const offset = trig
    ? rig.targets[6 + k].clone().sub(rig.both)
    : rig.targets[10 + k].clone().sub(rig.drift);
  const pos = focus < 0 ? offset : new T.Vector3();
  if (trig) pos.z -= 1.1;
  else pos.y += 1.75;
  return (
    <group
      ref={ref}
      position={pos}
      rotation-x={trig ? Math.PI / 2 : -Math.PI / 2}
    >
      {Array.from({ length: count }, (_, i) => (
        <mesh
          key={i}
          rotation-z={(-2 * Math.PI * (i + 1)) / count}
          geometry={shape}
        >
          <meshBasicMaterial
            color={[2.5, 1.46, 0.34]}
            transparent
            side={T.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ))}
      {rest && (
        <mesh>
          <ringGeometry args={[1.73, 1.75, 128]} />
          <meshBasicMaterial color="#ffe8b0" transparent />
        </mesh>
      )}
      {!trig && (
        <points ref={trail} frustumCulled={false}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[positions, 3]}
            />
          </bufferGeometry>
          <pointsMaterial
            size={0.087}
            color={[3, 1.49, 0.31]}
            depthWrite={false}
            blending={T.AdditiveBlending}
          />
        </points>
      )}
    </group>
  );
}
export function Guides({ rig }: { rig: Rig }) {
  const stage = useSession((s) => s.stage);
  return ["trigger", "rotate", "drift"].includes(stage) ? (
    <group key={stage}>
      <Gauge rig={rig} side={-1} />
      <Gauge rig={rig} side={1} />
    </group>
  ) : null;
}
