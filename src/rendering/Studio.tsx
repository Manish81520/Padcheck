import { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import { EquirectangularReflectionMapping } from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import panorama from "./studio.hdr?url";

export function Studio() {
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    // Three prefilters the linear panorama once per renderer for the full
    // roughness range. Keep that cache warm when switching controllers.
    const previous = scene.environment;
    let mounted = true;
    const texture = new HDRLoader().load(
      panorama,
      (map) => {
        if (!mounted) return;
        map.mapping = EquirectangularReflectionMapping;
        scene.environment = map;
      },
      undefined,
      () => {
        // The direct rig still lights diagnostics if the HDRI is unavailable.
      },
    );
    return () => {
      mounted = false;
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
    </>
  );
}
