import { Canvas } from "@react-three/fiber";
import { Controller } from "./Controller";
import { tap } from "../store/director";
import { Suspense } from "react";
export default function Scene() {
  return (
    <Canvas
      dpr={[1, 1.65]}
      camera={{ position: [0, 0, 40], near: 0.2, far: 120, fov: 31 }}
      gl={{ antialias: true, alpha: true }}
    >
      <Suspense fallback={null}>
        <Controller tap={tap} />
      </Suspense>
    </Canvas>
  );
}
