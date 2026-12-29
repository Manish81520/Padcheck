import { layouts } from "../hardware/layouts";
import { bindRig } from "./rig";
import { Guides } from "../effects/Guides";
import { Propagation } from "../effects/Propagation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF, Environment, Lightformer } from "@react-three/drei";
import * as T from "three";
import { CameraDirector } from "../cinematic/CameraDirector";
import { fx, GoldenParticles } from "../effects/GoldenParticles";
import { useSession, state, set, raw } from "../store/session";
import {
  Bloom,
  EffectComposer,
  DepthOfField,
} from "@react-three/postprocessing";
import type { DepthOfFieldEffect } from "postprocessing";
const damp = T.MathUtils.damp;
export function Controller({ tap }: { tap: (id: number) => void }) {
  const layout = useSession((s) => s.layout);
  const { scene } = useGLTF("/models/" + layout + ".glb");
  const { names } = layouts[layout];
  const rig = bindRig(scene, layout);
  const { leds } = rig;
  const { gl, camera, size, setDpr } = useThree();
  const group = useRef<T.Group>(null!),
    swing = useRef<T.Group>(null!),
    spot = useRef<T.PointLight>(null!),
    glow = useRef<T.Mesh>(null!),
    wave = useRef<T.Mesh>(null!);
  const director = useMemo(() => new CameraDirector(), []);
  const serial = useSession((s) => s.serial),
    reduced = useSession((s) => s.reduced);
  const dof = useRef<DepthOfFieldEffect>(null!);
  const [lite, low] = useState(false);
  const active = useSession((s) => s.stage === "button" && s.focus < 4);
  const perf = useRef({ frames: 0, elapsed: 0 });
  useEffect(() => {
    director.move(group.current, rig, camera as T.PerspectiveCamera);
    return () => {
      director.transition?.kill();
    };
  }, [serial, reduced, rig]);
  useEffect(() => {
    gl.compileAsync(glow.current.parent!.parent!.parent!, camera).catch(
      () => {},
    );
    set({ ready: true });
  }, []);
  useFrame(({ pointer }, delta) => {
    const dt = Math.min(0.06, delta),
      s = state(),
      cam = camera as T.PerspectiveCamera;
    if (!reduced)
      fx.clock += Math.min(0.24, delta) * (s.stage === "drift" ? 0.12 : 1);
    const time = fx.clock,
      p = director.progress.t;
    fx.reveal = s.stage === "intro" && !reduced ? Math.min(1, time * 0.43) : 1;
    director.update(cam, group.current);
    const f = director.focus;
    scene.position.copy(f).multiplyScalar(-1);
    const fly = s.stage === "connect" || s.stage === "intro";
    const turn = s.stage === "motion";
    const scale = Math.min(
      1,
      cam.aspect * (fly || s.stage === "result" ? 1.11 : 1.37),
    );
    swing.current.scale.setScalar(scale);
    swing.current.rotation.x = damp(
      swing.current.rotation.x,
      turn
        ? raw.tilt[1]
        : fly && !reduced
          ? pointer.y * 0.069 + Math.sin(time * 0.64) * 0.031
          : 0,
      4,
      dt,
    );
    swing.current.rotation.y = damp(
      swing.current.rotation.y,
      turn
        ? raw.tilt[0]
        : fly && !reduced
          ? pointer.x * 0.127 + Math.sin(time * 0.5) * 0.057
          : 0,
      4,
      dt,
    );
    swing.current.position.y =
      (reduced ? 0 : Math.sin(time * 1.12) * 0.074) + raw.beat * 0.058;
    cam.lookAt(0, 0, 0);
    cam.setViewOffset(
      size.width,
      size.height,
      0,
      size.height * (s.stage === "result" ? 0.25 : 0.133),
      size.width,
      size.height,
    );
    const pulse = performance.now() * 0.001 - raw.pulse;
    const breathe = 0.65 + 0.27 * Math.sin(time * 3);
    rig.update(dt, s.focus, breathe);
    leds.forEach(
      (m, i) =>
        (m.emissiveIntensity =
          (2.25 + 0.5 * breathe + Math.max(0, 1 - pulse * 1.8) * 5) *
          T.MathUtils.smoothstep(fx.reveal, 0.45 + i * 0.24, 0.72 + i * 0.25)),
    );
    const show = s.focus >= 0 && s.stage === "button";
    const bumper = s.focus === 4 || s.focus === 5;
    const r = [10, 11].includes(s.focus)
      ? 1.39
      : [4, 5].includes(s.focus)
        ? 1.31
        : s.focus >= 12
          ? 0.718
          : 0.704;
    glow.current.visible = show;
    glow.current.scale.setScalar(r);
    glow.current.rotation.x = bumper ? 0 : -Math.PI / 2;
    if (bumper) {
      glow.current.scale.set(1.33, 0.69, 1);
      glow.current.position.set(0, 0, -0.57);
    } else if (s.focus === 17 && layout === "dualsense") {
      glow.current.scale.set(3.18, 2.24, 1);
      glow.current.position.set(0, 0.24, 0);
    } else if (layout === "xbox" && s.focus >= 12 && s.focus <= 15) {
      glow.current.position.set(0, 0.25, 0);
      glow.current.scale.setScalar(0.51);
    } else if (layout === "xbox" && s.focus === 16) {
      glow.current.position.set(0, 0.15, 0);
      glow.current.scale.setScalar(0.89);
    } else
      glow.current.position.set(
        0,
        [10, 11].includes(s.focus) ? 0.49 : 0.105,
        0,
      );
    (glow.current.material as T.MeshBasicMaterial).opacity = breathe * p;
    wave.current.visible = pulse >= 0 && pulse < 0.83 && !reduced;
    wave.current.position.copy(glow.current.position);
    wave.current.position.y += 0.17;
    wave.current.scale.setScalar((show ? r : 2) + pulse * (show ? 3 : 10));
    (wave.current.material as T.MeshBasicMaterial).opacity = Math.max(
      0,
      0.95 - pulse * 1.3,
    );
    const light = spot.current;
    light.position.set(fly ? Math.sin(time * 0.8) * 9 : 0, 3, fly ? 0 : 0.2);
    light.intensity =
      (fly ? 28 : show ? breathe * 4 : 0) +
      Math.max(0, 1 - pulse * 1.6) * 32 +
      raw.beat * 22;
    if (dof.current?.target) dof.current.target.set(0, 0, 0.32 * scale);
    const counts = perf.current;
    counts.frames++;
    counts.elapsed += delta;
    if (counts.elapsed > 3) {
      if (counts.frames / counts.elapsed < 32) {
        if (gl.getPixelRatio() > 1)
          setDpr(Math.max(1, gl.getPixelRatio() - 0.25));
        else low(true);
      }
      counts.elapsed = counts.frames = 0;
    }
  });
  return (
    <>
      <Environment resolution={256} frames={1}>
        <Lightformer
          position={[-6, 4, 4]}
          rotation-y={Math.PI / 2}
          scale={[8, 1.4, 1]}
          intensity={3.8}
          color="#fff4de"
        />
        <Lightformer
          position={[0, 4, -5]}
          scale={[13, 1, 1]}
          intensity={6}
          color="#ffcb6b"
        />
        <Lightformer
          position={[6, 1, 1]}
          rotation-y={-Math.PI / 2}
          scale={[3, 7, 1]}
          intensity={2.5}
          color="#fff4de"
        />
        <Lightformer
          position={[0, 7, 1]}
          rotation-x={Math.PI / 2}
          scale={[7, 3, 1]}
          intensity={1.32}
        />
      </Environment>
      <ambientLight intensity={0.22} />
      <directionalLight
        position={[-4, 5, 5]}
        intensity={1.55}
        color="#fff9ed"
      />
      <directionalLight
        position={[1, -3, 4]}
        intensity={0.62}
        color="#bfc9df"
      />
      <directionalLight
        position={[-4, 4, -3]}
        intensity={4.6}
        color="#ffc359"
      />
      <directionalLight position={[5, 1, -3]} intensity={3.6} color="#ffcc73" />
      <group ref={swing}>
        <group ref={group}>
          <primitive
            object={scene}
            onPointerDown={(e: any) => {
              let o = e.object;
              while (o) {
                const i = names.indexOf(o.name);
                if (i >= 0) {
                  e.stopPropagation();
                  tap(i);
                  return;
                }
                o = o.parent;
              }
            }}
          />
          <Propagation scene={scene} />
          <Guides rig={rig} />
          <pointLight ref={spot} color="#ffbd59" distance={13} />
          {[glow, wave].map((ref, i) => (
            <mesh key={i} ref={ref} rotation-x={-Math.PI / 2}>
              <ringGeometry args={[i ? 0.986 : 0.964, 1, 128]} />
              <meshBasicMaterial
                side={T.DoubleSide}
                color={[2.4, 1.29, 0.38]}
                transparent
                depthWrite={false}
                blending={T.AdditiveBlending}
              />
            </mesh>
          ))}
        </group>
      </group>
      <GoldenParticles />
      {size.width > 700 && !lite && (
        <EffectComposer multisampling={2}>
          <Bloom
            mipmapBlur
            intensity={0.41}
            luminanceThreshold={0.88}
            radius={0.55}
          />
          <DepthOfField
            ref={dof}
            target={[0, 0, 1.4]}
            focalLength={0.009}
            bokehScale={active && !reduced ? 1.65 : 0}
            height={360}
          />
        </EffectComposer>
      )}
    </>
  );
}
