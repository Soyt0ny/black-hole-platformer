import { describe, expect, it } from 'vitest';
import { createCameraRig } from '../src/render/cameraRig.js';
import { createWorld } from '../src/game/world.js';
import { wallContact } from '../src/entities/player.js';
import { DT, NO_INPUT, level, runFor } from './helpers.js';

const fakeCamera = () => ({ position: { set() {} }, lookAt() {} });

describe('camera rig', () => {
  it('does not bob up and down while the player jumps on flat ground', () => {
    const w = createWorld(level(['....................', '....................', '....................', '....................', '..P.................', '####################']));
    const rig = createCameraRig(fakeCamera(), w.level);
    rig.snapTo(w);
    const ys = [];
    runFor(3, (i) => {
      w.step(DT, { ...NO_INPUT, jump: true, jumpPressed: i % 60 === 0 });
      ys.push(rig.update(w, DT).y);
    });
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(0.05);
  });

  it('does not swing sideways while the player wall-jumps up a shaft', () => {
    const pad = '.'.repeat(19);
    const rows = Array(16).fill(`${pad}#....#`).concat([`${pad}#.P..#`, '#'.repeat(25)]);
    const w = createWorld(level(rows));
    const rig = createCameraRig(fakeCamera(), w.level);
    rig.snapTo(w);
    const xs = [];
    const ys = [];
    runFor(5, (i) => {
      const p = w.player;
      const canJump = p.onGround || wallContact(p, w.grid) !== 0;
      w.step(DT, { left: p.facing < 0, right: p.facing > 0, jump: true, jumpPressed: canJump && i % 6 === 0 });
      const c = rig.update(w, DT);
      const inShaft = p.x > 20 && p.x < 24 && p.y < 17;
      if (i > 120 && inShaft) { xs.push(c.x); ys.push(c.y); }
    });
    expect(xs.length).toBeGreaterThan(100);
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(1.5);
    expect(Math.max(...ys)).toBeGreaterThan(12);
  });
});
