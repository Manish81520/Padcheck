import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";
import vs from "./shaders/particles.vert?raw";
import fs from "./shaders/particles.frag?raw";
import { state, raw } from "../app/session";
export function GoldenParticles({
  fx,
  quality,
}: {
  fx: { reveal: number; clock: number };
  quality: number;
}) {
  const [geo, mat] = useMemo(() => {
    const g = new T.BufferGeometry(),
      xyz = [],
      d = [];
    let seed = 9;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 21000; i++) {
      xyz.push(r(), (r() + r() + r() - 1.5) * 1.64, r() - 0.5);
      d.push(r(), r(), i ? r() : 0, r());
    }
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute("seed", new T.Float32BufferAttribute(d, 4));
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
    u.px.value = gl.getPixelRatio() * (size.width < 700 ? 0.74 : 1.05);
    geo.setDrawRange(
      0,
      quality === 0 ? 4200 : size.width < 700 || quality === 1 ? 9800 : 21000,
    );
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
