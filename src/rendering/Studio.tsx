import { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as T from "three";
export function Studio() {
  const { gl, scene } = useThree();
  useLayoutEffect(() => {
    const previous = scene.environment;
    const target = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType });
    const studio = new T.Scene();
    const panel = new T.PlaneGeometry();
    const lights = [
      [-6, 4, 4, 8, 1.4, 3.8, 0xfff4de],
      [0, 4, -5, 13, 1, 6, 0xffcb6b],
      [6, 1, 1, 3, 7, 3.5, 0xfff4de],
      [0, 7, 1, 7, 3, 1.32, 0xffffff],
    ];
    for (const [x, y, z, width, height, strength, color] of lights) {
      const material = new T.MeshBasicMaterial({
        color,
        side: T.DoubleSide,
        toneMapped: false,
      });
      material.color.multiplyScalar(strength);
      const light = new T.Mesh(panel, material);
      light.position.set(x, y, z);
      light.scale.set(width, height, 1);
      light.lookAt(0, 0, 0);
      studio.add(light);
    }
    new T.CubeCamera(0.1, 1000, target).update(gl, studio);
    scene.environment = target.texture;
    panel.dispose();
    studio.children.forEach((o) => {
      if (o instanceof T.Mesh) o.material.dispose();
    });
    return () => {
      scene.environment = previous;
      target.dispose();
    };
  }, [gl, scene]);
  return (
    <>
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
    </>
  );
}
