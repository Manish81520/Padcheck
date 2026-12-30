import { FileLoader, LoadingManager, type Texture, type Group } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { Layout } from "../domain/layouts";
import { bindRig } from "./rig";

export type LoadingStep = { stage: 0 | 1 | 2 | 3 | 4; fraction?: number };
type Observer = (step: LoadingStep) => void;
// Each file contains the shell, control meshes and embedded texture images.
// Share pending work as well as resolved rigs across switches and context recovery.
const models = new Map<Layout, ReturnType<typeof request>>();
function request(layout: Layout) {
  const manager = new LoadingManager();
  const observers = new Set<Observer>();
  let step: LoadingStep = { stage: 1 };
  function update(next: LoadingStep) {
    step = next;
    observers.forEach((fn) => fn(step));
  }
  const file = new FileLoader(manager).setResponseType("arraybuffer");
  let scene: Group | undefined;
  const promise = file
    .loadAsync("/models/" + layout + ".glb", ({ loaded, total }) => {
      // A compressed response may have no reliable total. Keep the transfer
      // active without assigning a fabricated percentage to it.
      update({
        stage: 1,
        fraction: total > 0 && loaded <= total ? loaded / total : undefined,
      });
    })
    .then(async (bytes) => {
      update({ stage: 2 });
      const gltf = await new GLTFLoader(manager)
        .setMeshoptDecoder(MeshoptDecoder)
        .parseAsync(bytes, "/models/");
      // GLTFLoader can recover from a broken image with a null texture.
      const textures: (Texture | null)[] =
        await gltf.parser.getDependencies("texture");
      if (
        !textures.length ||
        textures.some((t) => !t?.image?.width || !t.image.height)
      )
        throw Error("Missing controller texture");
      bindRig(gltf.scene, layout);
      scene = gltf.scene;
      update({ stage: 3 });
      return gltf.scene;
    });
  return {
    promise,
    manager,
    observers,
    get scene() {
      return scene;
    },
    get step() {
      return step;
    },
  };
}

export function watchModel(
  layout: Layout,
  progress: Observer,
  loaded: (model: Group) => void,
  failed: () => void,
) {
  const asset = models.get(layout) ?? request(layout);
  models.set(layout, asset);
  asset.observers.add(progress);
  progress(asset.step);
  let live = true;
  asset.promise.then(
    (scene) => {
      if (live) loaded(scene);
    },
    () => {
      if (models.get(layout) === asset) models.delete(layout);
      if (live) failed();
    },
  );
  return () => {
    live = false;
    asset.observers.delete(progress);
  };
}

export function cancelPending(layout: Layout) {
  const asset = models.get(layout);
  if (asset && asset.step.stage < 3) {
    models.delete(layout);
    asset.manager.abort();
  }
}

export const cachedModel = (layout: Layout) => models.get(layout)?.scene;
