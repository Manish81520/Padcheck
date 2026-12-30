import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo } from "react";
import * as T from "three";
import { raw, state } from "../app/session";
// Evaluate the shell wave in controller space, before the camera rig transform.
export function Propagation({ scene }: { scene: T.Group }) {
  const uniforms = useMemo(
    () => ({
      origin: { value: new T.Vector3() },
      age: { value: 5 },
      sweep: { value: -25 },
      impact: { value: 0 },
    }),
    [],
  );
  useLayoutEffect(() => {
    const materials = new Set<T.MeshStandardMaterial>();
    scene.traverse((o) => {
      if (
        o instanceof T.Mesh &&
        /Midnight|carbon|charcoal|graphite/.test(o.material.name)
      )
        materials.add(o.material);
    });
    for (const m of materials) {
      m.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader =
          "varying vec3 localPoint;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nlocalPoint=position;",
          );
        shader.fragmentShader =
          "varying vec3 localPoint; uniform vec3 origin; uniform float age,sweep,impact;\n" +
          shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
 float radius=length(localPoint-origin);
 float wave=exp(-pow(abs(radius-age*9.)*3.6,2.))*max(0.,1.-age);
 float rim=exp(-pow(abs(localPoint.x+sweep+localPoint.z*.36)*.6,2.));
 float grips=pow(smoothstep(4.,7.,abs(localPoint.x)),2.);
 outgoingLight+=vec3(1.,.51,.125)*(wave*.38+rim*.127+grips*impact*.34);
 #include <opaque_fragment>`,
          );
      };
      m.needsUpdate = true;
    }
    return () => {
      for (const m of materials) {
        m.onBeforeCompile = () => {};
        m.needsUpdate = true;
      }
    };
  }, [scene]);
  const particles = useMemo(() => {
    const p = [];
    for (let i = 0; i < 336; i++) {
      const a = i * 2.39996,
        r = 1 + Math.sin(i * 35.1) * 0.11;
      p.push(Math.sin(a) * r, 0.08 * Math.sin(47 * i), Math.cos(a) * r);
    }
    return new T.BufferGeometry().setAttribute(
      "position",
      new T.Float32BufferAttribute(p, 3),
    );
  }, []);
  const burst = useMemo(
    () =>
      new T.Points(
        particles,
        new T.PointsMaterial({
          size: 0.037,
          transparent: true,
          blending: T.AdditiveBlending,
          color: new T.Color(1.9, 1.03, 0.27),
          depthWrite: false,
        }),
      ),
    [particles],
  );
  useEffect(
    () => () => {
      particles.dispose();
      burst.material.dispose();
    },
    [],
  );
  useFrame(() => {
    const s = state(),
      age = Math.max(0, performance.now() / 1000 - raw.pulse);
    uniforms.age.value = s.reduced ? 5 : age;
    uniforms.origin.value.copy(scene.position).negate();
    uniforms.impact.value = raw.beat;
    if (!s.reduced && ["intro", "result", "connect"].includes(s.stage))
      uniforms.sweep.value =
        11 -
        22 *
          Math.min(
            1,
            s.stage === "intro"
              ? Math.max(0, (performance.now() / 1000 - start) / 3.2)
              : age / 1.35,
          );
    else uniforms.sweep.value = -25;
    burst.visible = !s.reduced && age < 0.74;
    burst.position.y = s.focus === 10 || s.focus === 11 ? 1.8 : 0.43;
    burst.scale.setScalar(0.46 + age * 4.6);
    burst.material.opacity = Math.max(0, 1 - age * 1.45);
  });
  const start = useMemo(() => performance.now() / 1000, []);
  return <primitive object={burst} />;
}
