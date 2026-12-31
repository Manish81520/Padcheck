import { layouts, type Layout } from "../domain/layouts";
import { bindRig } from "./rig";
import { Guides } from "./Guides";
import { Propagation } from "./Propagation";
import { useEffect, useMemo, useRef, useState } from "react";
import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { RenderWarmup } from "./renderWarmup";
import { FramePacer } from "./framePacer";
import { QualityBudget } from "./quality";
import * as T from "three";
import { CameraDirector } from "./CameraDirector";
import { GoldenParticles } from "./GoldenParticles";
import { useSession, state, raw } from "../app/session";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
const damp = T.MathUtils.damp;
export function Controller({
  tap,
  scene,
  layout,
  onReady,
  onFailure,
}: {
  layout: Layout;
  scene: T.Group;
  onReady: () => void;
  onFailure: () => void;
  tap: (id: number) => void;
}) {
  const { names } = layouts[layout];
  const rig = bindRig(scene, layout);
  const { leds } = rig;
  const { gl, camera, size, setDpr, invalidate, scene: glScene } = useThree();
  const group = useRef<T.Group>(null!),
    swing = useRef<T.Group>(null!),
    spot = useRef<T.PointLight>(null!),
    glow = useRef<T.Mesh>(null!),
    wave = useRef<T.Mesh>(null!);
  const pendingFocus = useRef<number | null>(null);
  const director = useMemo(() => new CameraDirector(), []);
  const serial = useSession((s) => s.serial),
    reduced = useSession((s) => s.reduced);
  const [quality, adjust] = useState(2);
  const wide = size.width > 700;
  const bloom = wide && quality === 2;
  // The composer uses NoToneMapping and restores Fiber's ACES default on
  // unmount. Match the desktop base image when dropping the bloom pass.
  useEffect(() => {
    if (!bloom)
      gl.toneMapping = wide ? T.NoToneMapping : T.ACESFilmicToneMapping;
  }, [gl, wide, bloom]);
  const fx = useMemo(() => ({ clock: 0, reveal: 0 }), []);
  const perf = useMemo(() => new QualityBudget(), []);
  const pacer = useMemo(() => new FramePacer(invalidate), [invalidate]);
  useEffect(() => {
    const canvas = gl.domElement;
    const pointer = () => {
      const s = state();
      if (s.stage === "connect" && !s.reduced) pacer.wake();
    };
    const visibility = () => (document.hidden ? pacer.stop() : pacer.wake());
    const observer = new IntersectionObserver(([entry]) => {
      pacer.visible = entry.isIntersecting;
      if (pacer.visible) pacer.wake();
    });
    observer.observe(canvas);
    canvas.addEventListener("pointermove", pointer);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      observer.disconnect();
      canvas.removeEventListener("pointermove", pointer);
      document.removeEventListener("visibilitychange", visibility);
      pacer.stop();
    };
  }, [gl, pacer]);
  useEffect(
    () => setDpr(Math.min(window.devicePixelRatio, [0.8, 1, 1.5][quality])),
    [quality, setDpr, size.width],
  );
  useEffect(() => {
    pacer.wake();
    delete gl.domElement.dataset.focusedButton;
    pendingFocus.current = state().stage === "button" ? state().focus : null;
    director.move(group.current, rig, camera as T.PerspectiveCamera);
    return () => {
      director.transition?.kill();
    };
  }, [serial, reduced, rig, pacer]);
  const ready = useRef({ onReady, onFailure });
  ready.current = { onReady, onFailure };
  // This scene requires WebGL 2. Unsupported contexts use the 2D view.
  const context = gl.getContext() as WebGL2RenderingContext;
  const warmup = useRef<RenderWarmup | null>(null);
  const live = useRef(false);
  useEffect(() => {
    let active = true;
    live.current = false;
    gl.compileAsync(scene, camera, glScene).then(
      () => {
        if (active) warmup.current = new RenderWarmup(context);
      },
      () => {
        if (active) ready.current.onFailure();
      },
    );
    return () => {
      active = false;
      warmup.current?.dispose();
      warmup.current = null;
    };
  }, [scene, glScene, camera, gl]);
  useFrame(({ pointer }, delta) => {
    if (warmup.current && quality === perf.level) {
      const result = warmup.current.poll(delta, document.hidden, quality);
      if (result !== "wait") {
        warmup.current.dispose();
        warmup.current = null;
        if (result === "failed") {
          ready.current.onFailure();
          return;
        }
        if (result === "lower") {
          perf.level--;
          adjust(perf.level);
          warmup.current = new RenderWarmup(context);
        } else {
          live.current = true;
          if (state().stage === "intro") {
            director.move(group.current, rig, camera as T.PerspectiveCamera);
            fx.clock = 0;
            delta = 0;
          }
          ready.current.onReady();
        }
      }
    }
    const dt = Math.min(0.06, delta),
      s = state(),
      cam = camera as T.PerspectiveCamera;
    if (!reduced)
      fx.clock += Math.min(0.24, delta) * (s.stage === "drift" ? 0.12 : 1);
    const time = fx.clock;
    // Exercise the full particle pass while the intro is still covered.
    fx.reveal =
      live.current && s.stage === "intro" && !reduced
        ? Math.min(1, time * 0.43)
        : 1;
    director.update(cam, group.current, size.width, size.height);
    const p = director.progress.t;
    if (p === 1 && pendingFocus.current !== null) {
      gl.domElement.dataset.focusedButton = String(pendingFocus.current);
      pendingFocus.current = null;
    }
    const f = director.focus;
    scene.position.copy(f).multiplyScalar(-1);
    const fly = s.stage === "connect" || s.stage === "intro";
    const turn = s.stage === "motion";
    const scale = Math.min(1, cam.aspect * director.framing);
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
    light.position.set(
      fly ? Math.sin(time * 0.8) * 9 : 0,
      fly ? 4.8 : 3,
      fly ? -2 : 0.2,
    );
    light.intensity =
      (fly ? 7 : show ? breathe * 2.6 : 0) +
      Math.max(0, 1 - pulse * 1.6) * 32 +
      raw.beat * 22;
    const measure = pacer.next(
      live.current && s.stage === "connect" && p === 1,
      reduced,
    );
    if (!live.current) return;
    const next = perf.sample(delta, !measure);
    if (next !== quality) adjust(next);
  });
  return (
    <>
      <group ref={swing}>
        <group ref={group}>
          <primitive
            object={scene}
            onPointerDown={(e: ThreeEvent<PointerEvent>) => {
              let o: T.Object3D | null = e.object;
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
      <GoldenParticles fx={fx} quality={quality} />
      {bloom && (
        <EffectComposer multisampling={window.devicePixelRatio > 1 ? 2 : 4}>
          <Bloom
            mipmapBlur
            intensity={0.38}
            luminanceThreshold={0.88}
            radius={0.55}
          />
        </EffectComposer>
      )}
    </>
  );
}
