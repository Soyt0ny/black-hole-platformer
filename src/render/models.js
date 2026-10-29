import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const NAMES = ['character', 'robot', 'fps/enemy-flying', 'coin', 'flag', 'platform', 'brick', 'grass', 'grass-small'];

export async function loadModels(onProgress) {
  const loader = new GLTFLoader();
  const base = `${import.meta.env.BASE_URL}models/`;
  const models = {};
  let done = 0;
  await Promise.all(NAMES.map(async (name) => {
    models[name] = await loader.loadAsync(`${base}${name}.glb`);
    onProgress?.(++done / NAMES.length);
  }));
  return models;
}

// Clones a model and scales it so its height matches `height`,
// with the bottom center at the origin. Returns { root, mixer, actions }.
export function instantiate(gltf, { height, tint, emissive } = {}) {
  const model = SkeletonUtils.clone(gltf.scene);
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    o.material = o.material.clone();
    o.material.envMapIntensity = 0.15;
    if (tint) o.material.color.multiply(new THREE.Color(tint));
    if (emissive) o.material.emissive = new THREE.Color(emissive);
  });
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model, true);
  const size = box.getSize(new THREE.Vector3());
  const s = height ? height / size.y : 1;
  model.scale.setScalar(s);
  model.position.set(-((box.min.x + box.max.x) / 2) * s, -box.min.y * s, -((box.min.z + box.max.z) / 2) * s);

  const root = new THREE.Group();
  root.add(model);
  let mixer = null;
  const actions = {};
  if (gltf.animations.length) {
    mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
  }
  return { root, model, mixer, actions, materials: collectMaterials(model) };
}

function collectMaterials(obj) {
  const mats = [];
  obj.traverse((o) => o.isMesh && mats.push(o.material));
  return mats;
}

// Cross-fades to an animation by name, if the model has it.
export function play(inst, name, fade = 0.15) {
  const next = inst.actions[name];
  if (!next || inst.current === next) return;
  next.reset().fadeIn(fade).play();
  inst.current?.fadeOut(fade);
  inst.current = next;
}
