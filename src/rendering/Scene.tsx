import { Studio } from "./Studio";
import { Canvas } from "@react-three/fiber";
import type { Group } from "three";
import { Controller } from "./Controller";
import { tap } from "../app/session";
import { useLayoutEffect, useState, useRef } from "react";
import type { Layout } from "../domain/layouts";
import {
  cachedModel,
  watchModel,
  cancelPending,
  type LoadingStep,
} from "./models";

type Props = {
  layout: Layout;
  onError: (message: string) => void;
  onProgress: (step: LoadingStep) => void;
};
export default function Scene({ layout, onError, onProgress }: Props) {
  const callbacks = useRef({ onError, onProgress });
  callbacks.current = { onError, onProgress };
  const host = useRef<HTMLDivElement>(null);
  const [model, setModel] = useState<{ layout: Layout; scene: Group }>();
  useLayoutEffect(() => {
    const el = host.current!;
    const lost = (event: Event) => {
      event.preventDefault();
      callbacks.current.onError("Graphics connection lost.");
    };
    const unsupported = () => callbacks.current.onError("WebGL 2 unavailable.");
    el.addEventListener("webglcontextcreationerror", unsupported, true);
    el.addEventListener("webglcontextlost", lost, true);
    if (!window.WebGL2RenderingContext) unsupported();
    return () => {
      el.removeEventListener("webglcontextcreationerror", unsupported, true);
      el.removeEventListener("webglcontextlost", lost, true);
    };
  }, []);
  useLayoutEffect(() => {
    let timer: number;
    const stop = watchModel(
      layout,
      (step) => {
        clearTimeout(timer);
        if (step.stage < 3)
          timer = window.setTimeout(() => {
            cancelPending(layout);
            callbacks.current.onError("3D loading timed out.");
          }, 12000);
        callbacks.current.onProgress(step);
      },
      (scene) => setModel({ layout, scene }),
      () => callbacks.current.onError("3D model unavailable."),
    );
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [layout]);
  const scene = model?.layout === layout ? model.scene : cachedModel(layout);
  return (
    <div ref={host} style={{ height: "100%" }}>
      <Canvas
        frameloop={scene ? "always" : "demand"}
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 40], near: 0.2, far: 120, fov: 31 }}
        gl={{ antialias: true, alpha: true }}
      >
        <Studio />
        {scene && (
          <Controller
            layout={layout}
            scene={scene}
            tap={tap}
            onReady={() => onProgress({ stage: 4 })}
            onFailure={() => onError("3D rendering unavailable.")}
          />
        )}
      </Canvas>
    </div>
  );
}
