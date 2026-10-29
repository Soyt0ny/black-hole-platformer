import * as THREE from 'three';
import { REPLAY_SAMPLE_RATE, replaySections } from '../game/recorder.js';
import { instantiate, play } from './models.js';

const SPEED = 2.5;
const MAX_GHOSTS = 40;
const DEAD_COLOR = new THREE.Color(0xff5252);
const LEADER_COLOR = new THREE.Color(0xffffff);

// Plays every attempt of one section at the same time, then the next section.
export function createReplay(scene, models, particles, segments) {
  const sections = replaySections(segments)
    .map((list) => list.filter((s) => s.frames.length >= 3).slice(-MAX_GHOSTS))
    .filter((list) => list.length);
  const ghosts = [];
  let index = 0;
  let t = 0;
  let current = [];

  function ghost(i) {
    if (!ghosts[i]) {
      const g = instantiate(models.character, { height: 1.05, emissive: 0x000000 });
      g.materials.forEach((m) => { m.transparent = true; m.userData.base = m.color.clone(); });
      play(g, 'walk');
      scene.add(g.root);
      ghosts[i] = g;
    }
    return ghosts[i];
  }

  function enter(i) {
    t = 0;
    current = sections[i].map((seg, k) => {
      const g = ghost(k);
      const leader = seg.end !== 'death';
      g.materials.forEach((m) => {
        m.color.copy(m.userData.base).lerp(leader ? LEADER_COLOR : DEAD_COLOR, leader ? 0 : 0.6);
        m.opacity = leader ? 0.95 : 0.55;
      });
      g.root.visible = true;
      return { seg, g, leader, burst: false };
    });
    ghosts.slice(current.length).forEach((g) => { g.root.visible = false; });
  }

  if (sections.length) enter(0);

  const sample = (frames, f) => {
    const i = Math.min(Math.floor(f), frames.length / 3 - 1);
    const j = Math.min(i + 1, frames.length / 3 - 1);
    const a = f - i;
    return {
      x: frames[i * 3] + (frames[j * 3] - frames[i * 3]) * a,
      y: frames[i * 3 + 1] + (frames[j * 3 + 1] - frames[i * 3 + 1]) * a,
      facing: frames[i * 3 + 2],
      vx: (frames[j * 3] - frames[i * 3]) * REPLAY_SAMPLE_RATE,
    };
  };

  let leaderPos = { x: 0, y: 0, facing: 1, vx: 0 };

  return {
    get done() {
      return index >= sections.length;
    },
    update(dt) {
      if (index >= sections.length) return leaderPos;
      t += dt * SPEED;
      const f = t * REPLAY_SAMPLE_RATE;
      let longest = 0;
      for (const c of current) {
        const n = c.seg.frames.length / 3;
        longest = Math.max(longest, n);
        if (f >= n) {
          if (!c.burst) {
            c.burst = true;
            c.g.root.visible = false;
            const end = sample(c.seg.frames, n - 1);
            if (!c.leader) particles.burst(end.x, end.y + 0.4, { count: 14, color: 0xff5252, speed: 5, up: 2, life: 0.5 });
          }
          continue;
        }
        const p = sample(c.seg.frames, f);
        c.g.root.position.set(p.x, p.y, c.leader ? 0.05 : 0);
        c.g.root.rotation.y = p.facing > 0 ? Math.PI / 2 - 0.35 : -Math.PI / 2 + 0.35;
        c.g.actions.walk.timeScale = Math.min(2.5, Math.abs(p.vx) / 4) * SPEED;
        c.g.mixer.update(dt);
        if (c.leader || !current.some((o) => o.leader)) leaderPos = p;
      }
      if (f >= longest + REPLAY_SAMPLE_RATE * 0.3) {
        index += 1;
        if (index < sections.length) enter(index);
      }
      return leaderPos;
    },
    dispose() {
      ghosts.forEach((g) => scene.remove(g.root));
    },
  };
}
