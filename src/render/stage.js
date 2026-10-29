import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { blendedZone, zoneAt } from './zones.js';

// Renderer, lights, sky, background and ambient particles. Nothing here touches gameplay.
export function createStage(canvas, level) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;

  const scene = new THREE.Scene();
  // Soft reflections so metal (saws, coins, crown) does not render black.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.25;
  scene.fog = new THREE.Fog(0xbfe3ff, 35, 130);
  const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 400);

  const hemi = new THREE.HemisphereLight(0xdff1ff, 0x5a7a3a, 1.5);
  const sun = new THREE.DirectionalLight(0xfff2d6, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 18, bottom: -10, near: 1, far: 70 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(hemi, sun, sun.target);

  const sky = createSky();
  scene.add(sky);
  const sunFace = createSunFace();
  scene.add(sunFace);
  const clouds = addClouds(scene, level);
  addHills(scene, level);
  addProps(scene, level);
  const motes = createMotes(scene);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  // High threshold: lit white surfaces (clouds, the player) must not bloom; only strong emissives do.
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.4, 2.2);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  return {
    renderer, scene, camera,
    update(cam, t, dt) {
      const z = blendedZone(cam.x);
      sky.material.uniforms.top.value.copy(z.skyTop);
      sky.material.uniforms.bottom.value.copy(z.skyBottom);
      scene.fog.color.copy(z.fog);
      hemi.color.copy(z.hemiSky);
      hemi.groundColor.copy(z.hemiGround);
      hemi.intensity = z.hemiI;
      sun.color.copy(z.sun);
      sun.intensity = z.sunI;
      // The shadow box follows the camera.
      sun.position.set(cam.x + 8, cam.y + 18, 14);
      sun.target.position.set(cam.x, cam.y, 0);
      sunFace.position.set(cam.x + 18, 30, -90);
      sunFace.scale.setScalar(1 - Math.min(1, z.rise / 1.6) * 0.35);
      sunFace.userData.face.color.copy(z.sun).lerp(new THREE.Color(0xffe066), 0.5);
      for (const c of clouds) c.position.x += c.userData.drift * dt;
      motes.update(cam, z, t, dt);
    },
    render: () => composer.render(),
  };
}

function createSky() {
  const geo = new THREE.SphereGeometry(300, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float t = smoothstep(-0.05, 0.6, vP.y); gl_FragColor = vec4(mix(bottom, top, t), 1.0); }',
  });
  return new THREE.Mesh(geo, mat);
}

// The smiling sun from the paper diorama.
function createSunFace() {
  const group = new THREE.Group();
  const faceMat = new THREE.MeshBasicMaterial({ color: 0xffe066, fog: false });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(5, 32, 16), faceMat));
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x2b2b2b, fog: false });
  for (const ex of [-1.6, 1.6]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8), eyeMat);
    eye.position.set(ex, 1, 4.8);
    group.add(eye);
  }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(2, 0.3, 8, 24, Math.PI), eyeMat);
  smile.rotation.z = Math.PI;
  smile.position.set(0, -0.6, 4.7);
  group.add(smile);
  group.userData.face = faceMat;
  return group;
}

function seeded(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function addClouds(scene, level) {
  const rand = seeded(11);
  const puffGeo = new THREE.IcosahedronGeometry(1, 1);
  const clouds = [];
  for (let x = 0; x < level.width + 20; x += 10 + rand() * 12) {
    const lava = zoneAt(x).rise > 1;
    const mat = new THREE.MeshStandardMaterial({
      color: lava ? 0x4a2a2a : 0xe9eef5, flatShading: true, roughness: 1, envMapIntensity: 0,
      emissive: lava ? 0x2a0800 : 0x000000, emissiveIntensity: lava ? 0.4 : 0,
    });
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < puffs; i++) {
      const puff = new THREE.Mesh(puffGeo, mat);
      const s = 1.2 + rand() * 1.2;
      puff.scale.set(s * 1.3, s, s);
      puff.position.set(i * 1.6 - puffs * 0.8, (rand() - 0.3) * 0.8, rand());
      cloud.add(puff);
    }
    cloud.position.set(x, 19 + rand() * 6, -34 - rand() * 22);
    cloud.userData.drift = 0.2 + rand() * 0.4;
    scene.add(cloud);
    clouds.push(cloud);
  }
  return clouds;
}

function addHills(scene, level) {
  const rand = seeded(7);
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const mats = new Map();
  const matFor = (c) => {
    if (!mats.has(c)) mats.set(c, new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 1, envMapIntensity: 0 }));
    return mats.get(c);
  };
  const layers = [{ z: -22, scale: 4, step: 10 }, { z: -42, scale: 8, step: 18 }, { z: -75, scale: 15, step: 30 }];
  layers.forEach((L, li) => {
    for (let x = -30; x < level.width + 40; x += L.step * (0.7 + rand() * 0.6)) {
      const zone = zoneAt(x);
      const hill = new THREE.Mesh(geo, matFor(zone.hills[li]));
      const s = L.scale * (0.7 + rand() * 0.6);
      const spiky = zone.rise > 1;
      hill.scale.set(s * (spiky ? 0.8 : 1.4), s * (spiky ? 1.6 : 1), s * 0.6);
      hill.position.set(x, 2 - s * 0.25, L.z - rand() * 4);
      scene.add(hill);
    }
  });
}

function groundTop(level, x) {
  for (let y = level.height - 1; y >= 0; y--) if (level.grid[y][x] === '#') return y + 1;
  return null;
}

// Trees in the meadow and sunset, rock spires and glowing crystals in the lava cave.
function addProps(scene, level) {
  const rand = seeded(23);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 1, envMapIntensity: 0 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x2b1d1d, flatShading: true, roughness: 0.9, envMapIntensity: 0 });
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0xff7043, emissive: 0xff3d00, emissiveIntensity: 1, flatShading: true });
  const foliageMats = new Map();
  const foliage = (c) => {
    if (!foliageMats.has(c)) foliageMats.set(c, new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.85, envMapIntensity: 0 }));
    return foliageMats.get(c);
  };
  const ball = new THREE.IcosahedronGeometry(1, 0);
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.18, 1, 6);
  const cone = new THREE.ConeGeometry(1, 1, 5);

  for (let x = 2; x < level.width - 2; x += 2 + rand() * 4) {
    const zone = zoneAt(x);
    const z = -3.4 - rand() * 4;
    const ix = Math.floor(x);
    const top = groundTop(level, ix);
    if (zone.rise > 1) {
      const baseY = top === null ? 3 : Math.min(top, 4);
      const spire = new THREE.Mesh(cone, rockMat);
      const h = 2 + rand() * 4;
      spire.scale.set(0.6 + rand() * 0.5, h, 0.6 + rand() * 0.5);
      spire.position.set(x, baseY + h / 2 - 0.2, z);
      spire.castShadow = true;
      scene.add(spire);
      if (rand() < 0.5) {
        const crystal = new THREE.Mesh(ball, crystalMat);
        crystal.scale.set(0.18, 0.4 + rand() * 0.3, 0.18);
        crystal.position.set(x + 0.4, baseY + 0.3, z + 0.6);
        scene.add(crystal);
      }
      continue;
    }
    if (top === null) continue;
    const tree = new THREE.Group();
    const treeY = Math.min(top, 4);
    const h = 1.4 + rand() * 1.6;
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.scale.y = h;
    trunk.position.y = h / 2;
    tree.add(trunk);
    const n = 2 + Math.floor(rand() * 2);
    for (let i = 0; i < n; i++) {
      const leaf = new THREE.Mesh(ball, foliage(zone.foliage[Math.floor(rand() * zone.foliage.length)]));
      const s = 0.7 + rand() * 0.5;
      leaf.scale.setScalar(s);
      leaf.position.set((rand() - 0.5) * 0.8, h + i * 0.45, (rand() - 0.5) * 0.6);
      tree.add(leaf);
    }
    tree.traverse((o) => { o.castShadow = true; });
    tree.position.set(x, treeY, z);
    scene.add(tree);
  }
}

// Pollen in the meadow, warm dust at sunset, rising embers in the lava cave.
function createMotes(scene) {
  const N = 140;
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, fog: false });
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 6, 4), mat, N);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const rand = seeded(5);
  const parts = Array.from({ length: N }, () => ({ x: (rand() - 0.5) * 36, y: rand() * 18, z: -4 + rand() * 7, ph: rand() * 6.28, s: 0.6 + rand() * 0.9 }));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  return {
    update(cam, z, t, dt) {
      mat.color.copy(z.mote);
      parts.forEach((p, i) => {
        p.y += z.rise * p.s * dt;
        p.x += Math.sin(t * 0.7 + p.ph) * 0.3 * dt;
        if (p.y > 20) p.y -= 20;
        const wx = cam.x - 18 + ((((p.x - cam.x) % 36) + 36) % 36);
        const flicker = 0.7 + Math.sin(t * 3 + p.ph) * 0.3;
        m.compose(v.set(wx, cam.y - 8 + p.y, p.z), q, sc.setScalar(p.s * flicker));
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
