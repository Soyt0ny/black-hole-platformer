import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createPlayer, updatePlayer, wallContact } from '../src/entities/player.js';
import { parseLevel } from '../src/level/parseLevel.js';
import { COYOTE_TIME, JUMP_BUFFER_TIME, WALL_SLIDE_SPEED } from '../src/config.js';
import { DT, NO_INPUT, level, runFor } from './helpers.js';

const FLAT = level(['..........', '..........', '..........', '..........', 'P.........', '##########']);

function settled(lvl = FLAT) {
  const p = createPlayer(lvl.spawn.x, lvl.spawn.y);
  runFor(0.2, () => { updatePlayer(p, DT, NO_INPUT, lvl.grid, []); });
  return p;
}

function peakJump(holdSeconds) {
  const p = settled();
  const groundY = p.y;
  let peak = p.y;
  runFor(1.5, (i) => {
    const t = i * DT;
    updatePlayer(p, DT, { ...NO_INPUT, jump: t < holdSeconds, jumpPressed: i === 0 }, FLAT.grid, []);
    peak = Math.max(peak, p.y);
  });
  return peak - groundY;
}

describe('player physics', () => {
  it('rests on the ground', () => {
    const p = settled();
    expect(p.onGround).toBe(true);
    expect(p.y).toBe(1);
  });

  it('jumps higher when the button is held (variable jump)', () => {
    const tap = peakJump(0.03);
    const hold = peakJump(1);
    expect(tap).toBeGreaterThan(0.5);
    expect(tap).toBeLessThan(1.5);
    expect(hold).toBeGreaterThan(2.5);
    expect(hold).toBeGreaterThan(tap * 2);
  });

  it('the eureka shaft cannot be jumped out of, but can be climbed with wall jumps', () => {
    const lvl = parseLevel(readFileSync(new URL('../levels/level1.txt', import.meta.url), 'utf8'));
    // The shaft's right wall: the first tall brick column that starts on the ground.
    const runFrom = (x, y) => { let n = 0; while (lvl.grid[y + n]?.[x] === 'B') n++; return n; };
    const shaftX = lvl.grid[4].findIndex((c, x) => c === 'B' && runFrom(x, 4) >= 8);
    const wallHeight = runFrom(shaftX, 4);
    expect(peakJump(1)).toBeLessThan(wallHeight);

    const p = createPlayer(shaftX - 2, 4);
    let peak = 0;
    runFor(8, (i) => {
      const canJump = p.onGround || wallContact(p, lvl.grid) !== 0;
      const toward = p.y > 4 + wallHeight ? 1 : p.facing;
      updatePlayer(p, DT, { left: toward < 0, right: toward > 0, jump: true, jumpPressed: canJump && i % 6 === 0 }, lvl.grid, []);
      peak = Math.max(peak, p.y);
      return p.x > shaftX + 1 && p.onGround;
    });
    expect(peak).toBeGreaterThan(4 + wallHeight);
    expect(p.x).toBeGreaterThan(shaftX + 1);
  });

  it('the lava chimney can be climbed with wall jumps from the pillar top', () => {
    const lvl = parseLevel(readFileSync(new URL('../levels/level1.txt', import.meta.url), 'utf8'));
    // The chimney's right wall: the tall brick column that rises out of the lava.
    const runFrom = (x, y) => { let n = 0; while (lvl.grid[y + n]?.[x] === 'B') n++; return n; };
    const lavaXs = lvl.grid[0].map((c, x) => (c === 'B' ? x : -1)).filter((x) => x >= 0 && lvl.grid[1][x - 1] === '~');
    const rightWall = lavaXs.find((x) => runFrom(x, 0) >= 12);
    const pillar = lavaXs.find((x) => x < rightWall);
    const top = runFrom(rightWall, 0);
    const p = createPlayer(pillar, runFrom(pillar, 0));
    let peak = 0;
    let dead = false;
    runFor(10, (i) => {
      const canJump = p.onGround || wallContact(p, lvl.grid) !== 0;
      // Walk off the pillar onto the chimney floor, climb, then drift right onto the exit platform.
      const walking = i < 40;
      const out = p.y > top || p.x > rightWall;
      const toward = walking ? 1 : out ? (p.x < rightWall + 2.5 ? 1 : 0) : p.facing;
      const climbing = !walking && !out;
      updatePlayer(p, DT, { left: toward < 0, right: toward > 0, jump: climbing, jumpPressed: climbing && canJump && i % 6 === 0 }, lvl.grid, []);
      peak = Math.max(peak, p.y);
      if (p.y < 3) { dead = true; return true; }
      return p.x > rightWall + 1 && p.onGround;
    });
    expect(dead).toBe(false);
    expect(peak).toBeGreaterThan(top);
  });

  it('stops at walls', () => {
    const lvl = level(['P.#', '###']);
    const p = createPlayer(lvl.spawn.x, lvl.spawn.y);
    runFor(1, () => { updatePlayer(p, DT, { ...NO_INPUT, right: true }, lvl.grid, []); });
    expect(p.x + p.w).toBeCloseTo(2, 5);
  });

  it('allows a jump shortly after walking off a ledge (coyote time)', () => {
    const lvl = level(['......', 'P.....', '##....', '......', '......']);
    const tryJumpAfter = (delay) => {
      const p = createPlayer(lvl.spawn.x, lvl.spawn.y);
      runFor(0.1, () => { updatePlayer(p, DT, NO_INPUT, lvl.grid, []); });
      runFor(2, () => {
        updatePlayer(p, DT, { ...NO_INPUT, right: true }, lvl.grid, []);
        return !p.onGround;
      });
      runFor(delay, () => { updatePlayer(p, DT, NO_INPUT, lvl.grid, []); });
      updatePlayer(p, DT, { ...NO_INPUT, jump: true, jumpPressed: true }, lvl.grid, []);
      return p.vy > 0;
    };
    expect(tryJumpAfter(COYOTE_TIME * 0.5)).toBe(true);
    expect(tryJumpAfter(COYOTE_TIME * 2)).toBe(false);
  });

  it('remembers a jump pressed just before landing (input buffer)', () => {
    const lvl = level(['P', '.', '.', '.', '#']);
    const p = createPlayer(lvl.spawn.x, lvl.spawn.y);
    let pressedAt = -1;
    let jumped = false;
    runFor(2, (i) => {
      const distance = p.y - 1;
      const press = pressedAt < 0 && p.vy < 0 && distance < Math.abs(p.vy) * JUMP_BUFFER_TIME * 0.6;
      if (press) pressedAt = i;
      updatePlayer(p, DT, { ...NO_INPUT, jump: pressedAt >= 0, jumpPressed: press }, lvl.grid, []);
      if (pressedAt >= 0 && p.vy > 0) { jumped = true; return true; }
    });
    expect(pressedAt).toBeGreaterThan(0);
    expect(jumped).toBe(true);
  });

  it('slides down a wall slowly while pushing into it', () => {
    const lvl = level(['#......', '#......', '#......', '#......', '#......', '#P.....', '#######']);
    const p = createPlayer(lvl.spawn.x, lvl.spawn.y);
    p.y = 5;
    p.x = 1;
    let maxFall = 0;
    runFor(0.6, () => {
      updatePlayer(p, DT, { ...NO_INPUT, left: true }, lvl.grid, []);
      maxFall = Math.max(maxFall, -p.vy);
    });
    expect(maxFall).toBeLessThanOrEqual(WALL_SLIDE_SPEED + 1e-9);
  });

  it('wall jumps up and away from the wall', () => {
    const lvl = level(['#......', '#......', '#......', '#......', '#......', '#P.....', '#######']);
    const p = createPlayer(lvl.spawn.x, lvl.spawn.y);
    p.y = 4;
    p.x = 1;
    runFor(0.1, () => { updatePlayer(p, DT, { ...NO_INPUT, left: true }, lvl.grid, []); });
    const events = updatePlayer(p, DT, { ...NO_INPUT, left: true, jump: true, jumpPressed: true }, lvl.grid, []);
    expect(events).toContain('wallJump');
    expect(p.vy).toBeGreaterThan(0);
    expect(p.vx).toBeGreaterThan(0);
  });

  it('climbs a shaft that is too tall to jump out of by bouncing between its walls', () => {
    const lvl = level(Array(14).fill('#...#').concat(['#.P.#', '#####']));
    expect(peakJump(1)).toBeLessThan(10);
    const p = createPlayer(lvl.spawn.x, lvl.spawn.y);
    let peak = 0;
    runFor(6, (i) => {
      const canJump = p.onGround || wallContact(p, lvl.grid) !== 0;
      const press = canJump && i % 6 === 0;
      const toward = p.facing;
      updatePlayer(p, DT, { left: toward < 0, right: toward > 0, jump: true, jumpPressed: press }, lvl.grid, []);
      peak = Math.max(peak, p.y);
    });
    expect(peak).toBeGreaterThan(10);
  });

  it('jumps up through floating platforms and lands on them from above', () => {
    const lvl = level(['...', '...', '---', 'P..', '###']);
    const p = createPlayer(lvl.spawn.x, lvl.spawn.y);
    runFor(0.1, () => { updatePlayer(p, DT, NO_INPUT, lvl.grid, []); });
    runFor(1.5, (i) => { updatePlayer(p, DT, { ...NO_INPUT, jump: true, jumpPressed: i === 0 }, lvl.grid, []); });
    expect(p.onGround).toBe(true);
    expect(p.y).toBe(3);
  });
});
