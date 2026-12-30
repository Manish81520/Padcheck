import { Canvas } from "@react-three/fiber";
import { useLoader } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Controller } from "./Controller";
import { tap, useSession } from "../app/session";
import { Suspense, useLayoutEffect, useState, useRef } from "react";
import type { Layout } from "../domain/layouts";

type Props = {
  attempt: number;
  onLoss: () => void;
  onReady: (layout: Layout) => void;
  onUnsupported: () => void;
  onLoad: () => void;
};
export default function Scene({
  attempt,
  onLoss,
  onReady,
  onUnsupported,
  onLoad,
}: Props) {
  const layout = useSession((s) => s.layout);
  const callbacks = useRef({ onLoad, onLoss, onReady, onUnsupported });
  callbacks.current = { onLoad, onLoss, onReady, onUnsupported };
  const host = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  useLayoutEffect(() => {
    const el = host.current!;
    const lost = (e: Event) => {
      e.preventDefault();
      callbacks.current.onLoss();
    };
    const unsupported = () => callbacks.current.onUnsupported();
    el.addEventListener("webglcontextcreationerror", unsupported, true);
    el.addEventListener("webglcontextlost", lost, true);
    if (!window.WebGL2RenderingContext) callbacks.current.onUnsupported();
    else {
      if (attempt) useLoader.clear(GLTFLoader, "/models/" + layout + ".glb");
      setEnabled(true);
    }
    return () => {
      el.removeEventListener("webglcontextcreationerror", unsupported, true);
      el.removeEventListener("webglcontextlost", lost, true);
    };
  }, [attempt]);
  useLayoutEffect(() => callbacks.current.onLoad(), [layout]);
  return (
    <div ref={host} style={{ height: "100%" }}>
      {enabled && (
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, 0, 40], near: 0.2, far: 120, fov: 31 }}
          gl={{ antialias: true, alpha: true }}
        >
          <Suspense fallback={null}>
            <Controller tap={tap} onReady={onReady} />
          </Suspense>
        </Canvas>
      )}
    </div>
  );
}
