import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import vs from "./shaders/particles.vert?raw";
import fs from "./shaders/particles.frag?raw";
import { state, raw } from "../app/session";
const capacity = 16000;
export function GoldenParticles({
  fx,
  quality,
}: {
  fx: { reveal: number; clock: number };
  quality: number;
}) {
  const [geo, mat] = useMemo(() => {
    const g = new T.BufferGeometry(),
      xyz = new Float32Array(capacity * 3),
      d = new Uint8Array(capacity * 4);
    let seed = 9;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < capacity; i++) {
      xyz[3 * i] = r();
      xyz[3 * i + 1] = (r() + r() + r() - 1.5) * 1.64;
      xyz[3 * i + 2] = r() - 0.5;
      d[4 * i] = r() * 256;
      d[4 * i + 1] = r() * 256;
      d[4 * i + 2] = r() * 256;
      d[4 * i + 3] = r() * 256;
    }
    g.setAttribute("position", new T.BufferAttribute(xyz, 3));
    g.setAttribute("seed", new T.BufferAttribute(d, 4, true));
    const m = new T.ShaderMaterial({
      vertexShader: vs,
      fragmentShader: fs,
      uniforms: Object.fromEntries(
        ["time", "px", "aspect", "show", "beat", "mode", "drift"].map((key) => [
          key,
          { value: 0 },
        ]),
      ),
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
    });
    return [g, m] as const;
  }, []);
  useEffect(
    () => () => {
      geo.dispose();
      mat.dispose();
    },
    [geo, mat],
  );
  useFrame(({ size, gl }, dt) => {
    const u = mat.uniforms,
      s = state();
    u.time.value = fx.clock;
    u.show.value = fx.reveal;
    u.beat.value = raw.beat;
    u.mode.value = T.MathUtils.damp(
      u.mode.value,
      s.stage === "vibrate" ? raw.effect + 1 : 0,
      5,
      dt,
    );
    u.drift.value = T.MathUtils.damp(
      u.drift.value,
      ["drift", "button", "rotate", "trigger", "result"].includes(s.stage)
        ? 1
        : 0,
      5,
      dt,
    );
    u.aspect.value = size.width / size.height;
    u.px.value =
      gl.getPixelRatio() *
      (size.width < 700 ? 0.87 : 1.05) *
      (quality === 2 && size.width > 700 ? 1 : 1.45);
    // During the reveal every point starts on the same pixel. Draw only
    // the spark until the ribbons spread, then fade out density in macros.
    const limit =
      quality === 0
        ? 3600
        : size.width < 700 || quality === 1
          ? 8000
          : capacity;
    const density =
      T.MathUtils.smoothstep(fx.reveal, 0.12, 0.64) *
      (1 - 0.64 * u.drift.value);
    geo.setDrawRange(0, Math.max(1, Math.round(limit * density)));
  });
  return (
    <points
      geometry={geo}
      material={mat}
      frustumCulled={false}
      renderOrder={-1}
    />
  );
}
