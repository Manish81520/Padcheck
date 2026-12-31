import { useLayoutEffect, useState, type ReactNode } from "react";
import { useThree } from "@react-three/fiber";
import { EquirectangularReflectionMapping } from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { watchLoadingTimeout } from "./loadingTimeout";
import panorama from "./studio.hdr?url";

export function Studio({ children }: { children: ReactNode }) {
  const [lit, setLit] = useState(false);
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    // Three prefilters the linear panorama once per renderer for the full
    // roughness range. Keep that cache warm when switching controllers.
    const previous = scene.environment;
    let pending = true;
    // If the optional panorama fails or stalls, keep the direct lights for
    // this renderer. A late HDR must not compile new shaders during the intro.
    const fallback = () => {
      if (!pending) return;
      pending = false;
      stop();
      setLit(true);
    };
    const stop = watchLoadingTimeout(fallback, 6000);
    const texture = new HDRLoader().load(
      panorama,
      (map) => {
        if (!pending) return;
        pending = false;
        stop();
        map.mapping = EquirectangularReflectionMapping;
        scene.environment = map;
        setLit(true);
      },
      undefined,
      fallback,
    );
    return () => {
      pending = false;
      stop();
      scene.environment = previous;
      texture.dispose();
    };
  }, [scene]);
  return (
    <>
      <hemisphereLight args={["#e6efff", "#b6bbc8", 0.22]} />
      <directionalLight position={[-5, 6, 4]} intensity={1.4} color="#f6f8ff" />
      <directionalLight
        position={[2, -4, 3]}
        intensity={0.78}
        color="#c4d1ee"
      />
      <directionalLight
        position={[-4, 4, -3]}
        intensity={3.5}
        color="#ffbd58"
      />
      <directionalLight position={[5, 1, -3]} intensity={3.2} color="#ffcc73" />
      {lit && children}
    </>
  );
}
