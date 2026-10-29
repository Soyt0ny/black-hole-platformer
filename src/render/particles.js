import * as THREE from 'three';

const MAX = 500;

// A fixed pool of small cubes drawn in one call.
export function createParticles(scene) {
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.6 }),
    MAX,
  );
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  for (let i = 0; i < MAX; i++) mesh.setColorAt(i, new THREE.Color(0xffffff));
  scene.add(mesh);

  const parts = Array.from({ length: MAX }, () => ({ life: 0 }));
  let next = 0;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const color = new THREE.Color();

  function burst(x, y, { count = 12, color: c = 0xffffff, speed = 4, up = 2, gravity = 12, life = 0.6, size = 0.14, spread = 1 } = {}) {
    for (let i = 0; i < count; i++) {
      const idx = next;
      const p = parts[idx];
      next = (next + 1) % MAX;
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.6);
      Object.assign(p, {
        x, y, z: (Math.random() - 0.5) * spread,
        vx: Math.cos(a) * s, vy: Math.abs(Math.sin(a)) * s + up, vz: (Math.random() - 0.5) * s,
        life, max: life, gravity, size: size * (0.6 + Math.random() * 0.8), rot: Math.random() * 6,
      });
      mesh.setColorAt(idx, color.set(c));
    }
    mesh.instanceColor.needsUpdate = true;
  }

  // Particles that start on a ring and fly into its center, for the black hole.
  function implode(x, y, { count = 6, radius = 2.2, life = 0.7, color: c = 0xce93d8, size = 0.1 } = {}) {
    for (let i = 0; i < count; i++) {
      const idx = next;
      const p = parts[idx];
      next = (next + 1) % MAX;
      const a = Math.random() * Math.PI * 2;
      const r = radius * (0.7 + Math.random() * 0.5);
      Object.assign(p, {
        x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, z: (Math.random() - 0.5) * 0.6,
        vx: -Math.cos(a) * r / life, vy: -Math.sin(a) * r / life, vz: 0,
        life, max: life, gravity: 0, size: size * (0.6 + Math.random() * 0.8), rot: Math.random() * 6,
      });
      mesh.setColorAt(idx, color.set(c));
    }
    mesh.instanceColor.needsUpdate = true;
  }

  function update(dt) {
    for (let i = 0; i < MAX; i++) {
      const p = parts[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rot += dt * 6;
      }
      const s = p.life > 0 ? p.size * (p.life / p.max) : 0;
      m.compose(pos.set(p.x ?? 0, p.y ?? 0, p.z ?? 0), q.setFromEuler(e.set(p.rot ?? 0, p.rot ?? 0, 0)), scl.set(s, s, s));
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  return { burst, implode, update };
}
