import * as THREE from 'three';
import { instantiate } from './models.js';
import { zoneAt } from './zones.js';
import { createBlackHole } from './blackHole.js';
import { portalProgress } from '../game/world.js';

const DEPTH = 3;
const PLATFORM_COLOR = 0x8e5cf7;

function firstMesh(gltf) {
  let mesh = null;
  gltf.scene.traverse((o) => { if (!mesh && o.isMesh) mesh = o; });
  return mesh;
}

function instanced(geometry, material, matrices, colors) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, matrices.length));
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  colors?.forEach((c, i) => mesh.setColorAt(i, c));
  mesh.count = matrices.length;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const mat4 = (x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(
  new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz),
);

function rand01(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function lavaMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform float time; varying vec3 vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec2 p = vW.xz * 0.9 + vec2(time*0.25, time*0.1);
        float v = n(p) * 0.6 + n(p*2.3 - time*0.4) * 0.4;
        vec3 c = mix(vec3(0.62,0.1,0.02), vec3(1.05,0.5,0.08), smoothstep(0.45, 0.85, v));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}

function makeStar() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.5 : 0.22;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const fn = i === 0 ? 'moveTo' : 'lineTo';
    shape[fn](Math.cos(a) * r, Math.sin(a) * r);
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
  geo.center();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xffd54f, emissive: 0xffb300, emissiveIntensity: 0.35, metalness: 0.1, roughness: 0.5, envMapIntensity: 0.2 }));
  const group = new THREE.Group();
  group.add(mesh);
  group.add(new THREE.PointLight(0xffd54f, 1.5, 4));
  return group;
}

function makeSaw() {
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xeef2f6, metalness: 0.85, roughness: 0.22 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 24), steel);
  disc.rotation.x = Math.PI / 2;
  group.add(disc);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 3), steel);
    tooth.position.set(Math.cos(a) * 0.41, Math.sin(a) * 0.41, 0);
    tooth.rotation.z = a - Math.PI / 2 + 0.4;
    group.add(tooth);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 12), new THREE.MeshStandardMaterial({ color: 0xc62828, emissive: 0x8e0000, emissiveIntensity: 0.6 }));
  hub.rotation.x = Math.PI / 2;
  group.add(hub);
  group.traverse((o) => { o.castShadow = true; });
  return group;
}

function questionTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ffc928';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#a86a00';
  g.lineWidth = 10;
  g.strokeRect(5, 5, 118, 118);
  g.fillStyle = '#7a4300';
  [[16, 16], [104, 16], [16, 104], [104, 104]].forEach(([x, y]) => g.fillRect(x, y, 8, 8));
  g.font = 'bold 92px Trebuchet MS, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#7a4300';
  g.fillText('?', 68, 72);
  g.fillStyle = '#fff6d0';
  g.fillText('?', 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSpring() {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 0.8), new THREE.MeshStandardMaterial({ color: 0x37474f }));
  base.position.y = 0.06;
  const coil = new THREE.Group();
  const coilMat = new THREE.MeshStandardMaterial({ color: 0xb0bec5, metalness: 0.9, roughness: 0.2 });
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 6, 16), coilMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.06 + i * 0.09;
    coil.add(ring);
  }
  coil.position.y = 0.1;
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.12, 20), new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00c853, emissiveIntensity: 0.8 }));
  group.add(base, coil, pad);
  group.traverse((o) => { o.castShadow = true; });
  return { group, coil, pad };
}

export function createLevelView(scene, models, level) {
  const { grid } = level;
  const root = new THREE.Group();
  scene.add(root);

  // Ground: dirt boxes, with a grass cap on tiles that have air above.
  const dirt = [];
  const caps = [];
  const dirtColors = [];
  const capColors = [];
  const bricks = [];
  const platforms = [];
  const spikes = [];
  const glows = [];
  const lavaRuns = [];
  const railRuns = [];
  const doorCols = {};
  const exitCols = {};
  for (let y = 0; y < level.height; y++) {
    let lavaStart = -1;
    let railStart = -1;
    for (let x = 0; x <= level.width; x++) {
      const ch = x < level.width ? grid[y][x] : '.';
      const above = y + 1 < level.height ? grid[y + 1][x] : '.';
      if (ch === '~' && (above !== '~')) { if (lavaStart < 0) lavaStart = x; } else if (lavaStart >= 0) { lavaRuns.push({ x: lavaStart, w: x - lavaStart, y }); lavaStart = -1; }
      if (ch === '=') { if (railStart < 0) railStart = x; } else if (railStart >= 0) { railRuns.push({ x: railStart, w: x - railStart, y }); railStart = -1; }
      if (x === level.width) break;
      if (ch === '#') {
        const top = above !== '#';
        const zone = zoneAt(x);
        const shade = 0.9 + rand01(x, y) * 0.2;
        const depthShade = Math.max(0.55, 1 - (3 - Math.min(3, y)) * 0.12);
        dirt.push(mat4(x + 0.5, y + 0.5 - (top ? 0.1 : 0), 0, 1, top ? 0.8 : 1, DEPTH));
        dirtColors.push(new THREE.Color(zone.dirt).multiplyScalar(shade * depthShade));
        if (top) {
          caps.push(mat4(x + 0.5, y + 0.9, 0, 1.02, 0.22, DEPTH + 0.04));
          capColors.push(new THREE.Color(zone.grass).multiplyScalar(shade));
        }
      } else if (ch === 'B') {
        bricks.push(mat4(x + 0.5, y, 0, 1, 1, 1.6));
      } else if (ch === '-') {
        platforms.push(mat4(x + 0.5, y + 1 - 0.38, 0, 0.5, 0.7, 0.7));
        glows.push(new THREE.Vector3(x + 0.5, y + 0.55, 0));
      } else if (ch === '^') {
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) spikes.push(mat4(x + 0.18 + i * 0.32, y + 0.25, -0.35 + j * 0.7));
      } else if (ch === 'D') {
        (doorCols[x] ??= []).push(y);
      } else if (ch === 'E') {
        (exitCols[x] ??= []).push(y);
      }
    }
  }

  const dirtMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, envMapIntensity: 0 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, envMapIntensity: 0 });
  root.add(instanced(new THREE.BoxGeometry(1, 1, 1), dirtMat, dirt, dirtColors));
  root.add(instanced(new THREE.BoxGeometry(1, 1, 1), capMat, caps, capColors));

  // A wide strip of land behind the play area, so background props stand on something.
  const back = [];
  const backColors = [];
  for (let x = -12; x < level.width + 12; x++) {
    const cx = Math.max(0, Math.min(level.width - 1, x));
    let top = 0;
    for (let y = level.height - 1; y >= 0; y--) if (grid[y][cx] === '#') { top = y + 1; break; }
    const lava = grid.some((row) => row[cx] === '~');
    if (lava || top === 0) continue;
    const t = Math.min(top, 4);
    back.push(mat4(x + 0.5, t / 2 - 0.02, -1.5 - 4.5, 1.001, t, 9));
    backColors.push(new THREE.Color(zoneAt(cx).grass).multiplyScalar(0.78 + rand01(x, 99) * 0.1));
  }
  root.add(instanced(new THREE.BoxGeometry(1, 1, 1), capMat, back, backColors));

  const brick = firstMesh(models.brick);
  root.add(instanced(brick.geometry, brick.material, bricks));

  const plat = firstMesh(models.platform);
  const platMat = new THREE.MeshStandardMaterial({ color: PLATFORM_COLOR, roughness: 0.6 });
  root.add(instanced(plat.geometry, platMat, platforms));

  // The orange glow under each floating platform, like the paper prototype.
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xff9100, emissive: 0xff6d00, emissiveIntensity: 1.2 });
  const glowGeo = new THREE.SphereGeometry(0.16, 12, 8);
  root.add(instanced(glowGeo, glowMat, glows.map((v) => mat4(v.x, v.y, 0, 1, 0.6, 1))));

  const spikeMat = new THREE.MeshStandardMaterial({ color: 0x3a3f4b, metalness: 0.7, roughness: 0.35, emissive: 0x6a0010, emissiveIntensity: 0.6 });
  root.add(instanced(new THREE.ConeGeometry(0.15, 0.5, 4), spikeMat, spikes));

  const lavaMat = lavaMaterial();
  for (const run of lavaRuns) {
    const depthBelow = run.y + 3.8;
    const lava = new THREE.Mesh(new THREE.BoxGeometry(run.w, depthBelow, 12), lavaMat);
    lava.position.set(run.x + run.w / 2, run.y + 0.8 - depthBelow / 2, -4);
    root.add(lava);
    for (let x = run.x + 4; x < run.x + run.w; x += 10) {
      const light = new THREE.PointLight(0xff5722, 7, 10, 1.6);
      light.position.set(x, run.y + 1.6, 1.5);
      root.add(light);
    }
  }

  // Grass tufts on top tiles, kept off the path at z = 0.
  for (let y = 0; y < level.height; y++) {
    for (let x = 0; x < level.width; x++) {
      if (grid[y][x] !== '#' || (y + 1 < level.height && grid[y + 1][x] !== '.')) continue;
      const r = rand01(x, y);
      if (r > 0.45) continue;
      const tuft = instantiate(r < 0.2 ? models.grass : models['grass-small'], { height: 0.35 + r });
      tuft.root.position.set(x + 0.5, y + 1, r < 0.22 ? -1.1 : 1.1);
      tuft.root.rotation.y = r * 20;
      root.add(tuft.root);
    }
  }

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x5d4e6d, roughness: 0.8, emissive: 0x3a0060, emissiveIntensity: 0.4 });
  const makeGate = (cols, startOpen) => Object.entries(cols).map(([x, ys]) => {
    const y0 = Math.min(...ys);
    const h = Math.max(...ys) - y0 + 1;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, h, DEPTH - 0.2), stoneMat);
    mesh.castShadow = true;
    const base = y0 + h / 2;
    mesh.position.set(Number(x) + 0.5, startOpen ? base - h - 0.1 : base, 0);
    root.add(mesh);
    return { mesh, base, h };
  });
  const doors = makeGate(doorCols, true);
  const exits = makeGate(exitCols, false);

  const railMat = new THREE.MeshStandardMaterial({ color: 0x263238, metalness: 0.6, roughness: 0.5 });
  for (const run of railRuns) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(run.w - 0.4, 0.1, 0.1), railMat);
    rail.position.set(run.x + run.w / 2, run.y + 0.5, -0.25);
    root.add(rail);
    for (const end of [run.x + 0.2, run.x + run.w - 0.2]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), railMat);
      cap.position.set(end, run.y + 0.5, -0.25);
      root.add(cap);
    }
  }

  const saws = level.saws.map(() => {
    const saw = makeSaw();
    saw.scale.setScalar(1.15);
    root.add(saw);
    return saw;
  });

  const qTex = questionTexture();
  const qMat = new THREE.MeshStandardMaterial({ map: qTex, emissive: 0xffb300, emissiveIntensity: 0.25, roughness: 0.5 });
  const usedMat = new THREE.MeshStandardMaterial({ color: 0x9c6b3c, roughness: 0.9 });
  const qGeo = new THREE.BoxGeometry(1, 1, 1);
  const blocks = level.blocks.map((b) => {
    const mesh = new THREE.Mesh(qGeo, qMat);
    mesh.position.set(b.x + 0.5, b.y + 0.5, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  });

  const coins = level.coins.map((c) => {
    const inst = instantiate(models.coin, { height: 0.6, emissive: 0xffa000 });
    inst.materials.forEach((m) => { m.emissiveIntensity = 0.3; });
    inst.root.position.set(c.x + 0.5, c.y + 0.2, 0);
    root.add(inst.root);
    return inst.root;
  });

  const stars = level.stars.map((s) => {
    const star = makeStar();
    star.position.set(s.x + 0.5, s.y + 0.5, 0);
    root.add(star);
    return star;
  });

  const springs = level.springs.map((s) => {
    const sp = makeSpring();
    sp.group.position.set(s.x + 0.5, s.y, 0);
    root.add(sp.group);
    return sp;
  });

  const checkpoints = level.checkpoints.map((c) => {
    const inst = instantiate(models.flag, { height: 1.6, emissive: 0x000000 });
    inst.root.position.set(c.x + 0.5, c.y, -1);
    inst.materials.forEach((m) => { m.userData.color = m.color.clone(); m.color.set(0xbbbbbb); });
    root.add(inst.root);
    return { ...inst, active: false };
  });

  const goalHole = level.goal ? createBlackHole() : null;
  if (goalHole) root.add(goalHole.group);
  const spawnHole = createBlackHole();
  spawnHole.group.position.set(level.spawn.x + 0.5, level.spawn.y + 0.5, 0);
  root.add(spawnHole.group);

  const moverMeshes = level.movers.map((m) => {
    const group = new THREE.Group();
    const slab = new THREE.Mesh(plat.geometry, platMat);
    for (let i = 0; i < m.w; i++) {
      const s = slab.clone();
      s.scale.set(0.5, 0.7, 0.7);
      s.position.set(i + 0.5, 0.4 - 0.38, 0);
      s.castShadow = true;
      group.add(s);
      const g = new THREE.Mesh(glowGeo, glowMat);
      g.position.set(i + 0.5, -0.05, 0);
      group.add(g);
    }
    root.add(group);
    return group;
  });

  return {
    update(world, t, dt) {
      lavaMat.uniforms.time.value = t;
      world.coins.forEach((c, i) => {
        coins[i].visible = !c.taken;
        coins[i].rotation.y = t * 3 + i * 0.4;
      });
      world.stars.forEach((s, i) => {
        stars[i].visible = !s.taken;
        stars[i].rotation.y = t * 2;
        stars[i].position.y = s.y + 0.5 + Math.sin(t * 2.5) * 0.15;
      });
      world.springs.forEach((s, i) => {
        const k = s.squash;
        const sy = 1 + Math.sin(k * Math.PI * 3) * 0.6 * k;
        springs[i].coil.scale.y = sy;
        springs[i].pad.position.y = 0.16 + 0.36 * sy;
      });
      checkpoints.forEach((cp, i) => {
        const active = i <= world.checkpointIndex;
        if (active !== cp.active) {
          cp.active = active;
          cp.materials.forEach((m) => m.color.copy(active ? m.userData.color : new THREE.Color(0xbbbbbb)));
        }
        cp.root.rotation.y = active ? Math.sin(t * 3 + i) * 0.15 : 0;
      });
      world.movers.forEach((m, i) => moverMeshes[i].position.set(m.x, m.y, 0));
      world.saws.forEach((s, i) => {
        saws[i].position.set(s.x, s.y, 0);
        saws[i].rotation.z = -s.angle;
      });
      world.blocks.forEach((b, i) => {
        blocks[i].material = b.used ? usedMat : qMat;
        blocks[i].position.y = b.y + 0.5 + Math.sin(b.bump * Math.PI) * 0.3;
      });
      const k = 1 - Math.exp(-dt * 6);
      for (const d of doors) {
        const target = world.fightActive ? d.base : d.base - d.h - 0.1;
        d.mesh.position.y += (target - d.mesh.position.y) * k;
        d.mesh.visible = d.mesh.position.y > d.base - d.h + 0.05;
      }
      for (const e of exits) {
        const target = world.exitOpen ? e.base - e.h - 0.1 : e.base;
        e.mesh.position.y += (target - e.mesh.position.y) * k * 0.6;
        e.mesh.visible = e.mesh.position.y > e.base - e.h + 0.05;
      }
      const prog = portalProgress(world);
      if (goalHole) {
        goalHole.group.position.set(world.goalPortal.x, world.goalPortal.y, 0);
        const pull = world.mode === 'absorbing' || world.mode === 'won' ? prog : 0;
        goalHole.update(t, { scale: 1 + Math.sin(pull * Math.PI) * 0.5, power: 1 + pull });
      }
      // The start hole opens, lets the player out, then closes.
      const open = world.mode === 'spawning'
        ? THREE.MathUtils.smoothstep(prog, 0, 0.25) * (1 - THREE.MathUtils.smoothstep(prog, 0.7, 1))
        : 0;
      spawnHole.update(t, { scale: open, power: 1.4 });
    },
  };
}
