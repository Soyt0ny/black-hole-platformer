import * as THREE from 'three';
import { isBossVulnerable } from '../entities/boss.js';
import { instantiate, play } from './models.js';
import { portalProgress } from '../game/world.js';

const SIDE_TURN = 0.35;
const faceAngle = (facing) => (facing > 0 ? Math.PI / 2 - SIDE_TURN : -Math.PI / 2 + SIDE_TURN);

function turnToward(obj, facing, dt, speed = 14) {
  const target = faceAngle(facing);
  obj.rotation.y += (target - obj.rotation.y) * (1 - Math.exp(-dt * speed));
}

function onceClip(inst, name) {
  const a = inst.actions[name];
  if (a) {
    a.setLoop(THREE.LoopOnce);
    a.clampWhenFinished = true;
  }
}

export function createActors(scene, models, level) {
  const player = instantiate(models.character, { height: 1.05 });
  const pivot = new THREE.Group();
  pivot.add(player.root);
  scene.add(pivot);
  play(player, 'idle');
  const squash = new THREE.Vector2(1, 1);

  // The star's shield: a bubble with a bright rim.
  const bubble = new THREE.Mesh(
    new THREE.SphereGeometry(0.72, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      transparent: true,
      depthWrite: false,
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float time; varying vec3 vN; varying vec3 vV; void main(){ float rim = pow(1.0 - abs(dot(vN, vV)), 2.2); vec3 c = mix(vec3(1.0,0.85,0.3), vec3(0.5,0.9,1.0), 0.5 + 0.5 * sin(time * 3.0)); gl_FragColor = vec4(c, 0.08 + rim * 0.8); }',
    }),
  );
  bubble.position.y = 0.48;
  pivot.add(bubble);

  const enemies = level.enemies.map((spec) => {
    let inst;
    if (spec.type === 'flyer') {
      inst = instantiate(models['fps/enemy-flying'], { height: 0.9 });
    } else {
      const tint = spec.type === 'fastWalker' ? 0xff7043 : undefined;
      inst = instantiate(models.robot, { height: 1.05, tint });
      play(inst, 'Walking');
      if (spec.type === 'fastWalker') inst.actions.Walking.timeScale = 1.7;
    }
    scene.add(inst.root);
    return inst;
  });

  let boss = null;
  if (level.boss) {
    boss = instantiate(models.robot, { height: 2.9, tint: 0xff4d4d, emissive: 0x000000 });
    ['Death', 'Sitting', 'Jump', 'Punch'].forEach((n) => onceClip(boss, n));
    scene.add(boss.root);
    play(boss, 'Idle');
  }

  // "Stomp me now": a bouncing arrow above the boss and a ring at its feet.
  const markerMat = new THREE.MeshBasicMaterial({ color: 0xffeb3b });
  const arrow = new THREE.Group();
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.5, 4), markerMat);
  head.rotation.x = Math.PI;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.4, 0.16), markerMat);
  shaft.position.y = 0.42;
  arrow.add(head, shaft);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.06, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffeb3b, transparent: true, opacity: 0.8 }));
  ring.rotation.x = Math.PI / 2;
  scene.add(arrow, ring);

  const shockMat = new THREE.MeshStandardMaterial({ color: 0xffab40, emissive: 0xff6d00, emissiveIntensity: 1.6, transparent: true, opacity: 0.9 });
  const shockGeo = new THREE.ConeGeometry(0.35, 0.6, 6);
  const shocks = [];

  const BOSS_ANIM = { sleep: 'Idle', roar: 'Yes', walk: 'Walking', telegraph: 'Punch', leap: 'Jump', recover: 'Sitting', stunned: 'Sitting', charge: 'Running', hurt: 'No', dead: 'Death' };

  return {
    playerRoot: pivot,
    onEvent(ev) {
      if (ev.type === 'jump' || ev.type === 'spring' || ev.type === 'wallJump') squash.set(0.7, 1.35);
      else if (ev.type === 'land') squash.set(1.35, 0.7);
      else if (ev.type === 'stomp' || ev.type === 'bossHit') squash.set(0.8, 1.25);
    },
    update(world, t, dt, { hidePlayer = false } = {}) {
      const p = world.player;
      const blink = world.invuln > 0 && Math.floor(t * 18) % 2 === 0;
      pivot.visible = world.mode !== 'dying' && !hidePlayer && !blink;
      bubble.visible = world.shield;
      bubble.material.uniforms.time.value = t;
      bubble.scale.setScalar(1 + Math.sin(t * 4) * 0.04);
      pivot.position.set(p.x + p.w / 2, p.y, 0);
      turnToward(player.root, p.sliding ? -p.wallDir : p.facing, dt, p.sliding ? 30 : 14);
      if (p.sliding) play(player, 'static', 0.05);
      else if (!p.onGround) play(player, 'jump', 0.08);
      else if (Math.abs(p.vx) > 0.5) {
        play(player, 'walk');
        player.actions.walk.timeScale = Math.abs(p.vx) / 4;
      } else play(player, 'idle');
      squash.lerp(new THREE.Vector2(1, 1), 1 - Math.exp(-dt * 12));
      // Black hole: grow out of it at the start, shrink into it at the goal.
      const prog = portalProgress(world);
      let size = 1;
      if (world.mode === 'spawning') size = THREE.MathUtils.smoothstep(prog, 0.3, 0.7);
      else if (world.mode === 'absorbing' || world.mode === 'won') size = 1 - THREE.MathUtils.smoothstep(prog, 0, 0.9);
      pivot.scale.set(squash.x * size, squash.y * size, squash.x * size);
      pivot.position.y += (1 - size) * p.h * 0.5;
      pivot.rotation.z = (1 - size) * 9;
      player.mixer.update(dt);

      world.enemies.forEach((e, i) => {
        const inst = enemies[i];
        inst.root.visible = e.alive;
        if (!e.alive) return;
        inst.root.position.set(e.x + e.w / 2, e.y, 0);
        if (e.type === 'flyer') {
          inst.root.rotation.y = faceAngle(e.facing);
          inst.root.rotation.z = Math.sin(t * 8) * 0.1;
        } else {
          turnToward(inst.root, e.facing, dt);
          inst.mixer.update(dt);
        }
      });

      if (boss) {
        const b = world.boss;
        boss.root.position.set(b.x + b.w / 2, b.y, 0);
        turnToward(boss.root, b.facing, dt, 8);
        play(boss, BOSS_ANIM[b.state], 0.12);
        boss.mixer.update(dt);
        const blink = b.invuln > 0 && b.state !== 'dead' && Math.floor(t * 16) % 2 === 0;
        boss.root.visible = !blink;
        const vulnerable = isBossVulnerable(b);
        arrow.visible = vulnerable;
        ring.visible = vulnerable;
        arrow.position.set(b.x + b.w / 2, b.y + b.h + 0.75 + Math.abs(Math.sin(t * 6)) * 0.35, 0);
        arrow.rotation.y = t * 2;
        ring.position.set(b.x + b.w / 2, b.y + 0.05, 0);
        ring.scale.setScalar(1 + (t * 1.5 % 1) * 0.4);
        ring.material.opacity = 0.8 * (1 - (t * 1.5 % 1));
        const glow = vulnerable ? 0.1 + Math.sin(t * 10) * 0.07 : 0;
        const charging = b.state === 'telegraph' || b.state === 'charge';
        boss.materials.forEach((m) => {
          m.emissive.setRGB(glow + (charging ? 0.25 : 0), glow * 0.85, 0);
        });
      }

      while (shocks.length < world.shockwaves.length) {
        const m = new THREE.Mesh(shockGeo, shockMat);
        scene.add(m);
        shocks.push(m);
      }
      shocks.forEach((m, i) => {
        const s = world.shockwaves[i];
        m.visible = Boolean(s);
        if (!s) return;
        m.position.set(s.x + s.w / 2, s.y + 0.3, 0);
        m.rotation.y = t * 12;
        m.scale.y = 0.8 + Math.sin(t * 30 + i) * 0.2;
      });
    },
  };
}
