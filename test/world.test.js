import { describe, expect, it } from 'vitest';
import { countCoins, createWorld } from '../src/game/world.js';
import { BOSS_HP, PORTAL_ABSORB_TIME, PORTAL_SPAWN_TIME, RESPAWN_DELAY, SHIELD_INVULN } from '../src/config.js';
import { DT, NO_INPUT, level, runFor } from './helpers.js';

const types = (w) => w.events.map((e) => e.type);

describe('world', () => {
  it('kills a walker that the player lands on, and bounces the player', () => {
    const w = createWorld(level(['....', '....', '....', 'P...', '.w..', '####']));
    w.player.x = 1.15;
    w.player.y = 2.2;
    w.player.vy = -5;
    runFor(0.5, () => { w.step(DT, NO_INPUT); return types(w).includes('stomp'); });
    expect(w.enemies[0].alive).toBe(false);
    expect(w.player.vy).toBeGreaterThan(0);
    expect(w.mode).toBe('play');
  });

  it('kills the player on side contact and respawns at the checkpoint in under 1 s', () => {
    const w = createWorld(level(['P.C...w..', '#########']));
    let stepsToRespawn = 0;
    let dead = false;
    runFor(5, () => {
      w.step(DT, { ...NO_INPUT, right: true });
      if (w.mode === 'dying') dead = true;
      if (dead) stepsToRespawn += 1;
      return dead && w.mode === 'play';
    });
    expect(w.deaths).toBe(1);
    expect(stepsToRespawn * DT).toBeLessThan(1);
    expect(stepsToRespawn * DT).toBeGreaterThanOrEqual(RESPAWN_DELAY);
    expect(w.player.x).toBeCloseTo(2.5 - w.player.w / 2);
    expect(w.enemies[0].alive).toBe(true);
  });

  it('kills the player on spikes, lava and falling out of the world', () => {
    for (const rows of [['P^', '##'], ['P.', '#~'], ['P..', '#..']]) {
      const w = createWorld(level(rows));
      runFor(3, () => { w.step(DT, { ...NO_INPUT, right: true }); return w.mode === 'dying'; });
      expect(w.mode).toBe('dying');
    }
  });

  it('launches the player from a spring higher than a full jump', () => {
    const w = createWorld(level(Array(12).fill('...').concat(['PS.', '###'])));
    let peak = 0;
    runFor(2, () => { w.step(DT, { ...NO_INPUT, right: w.player.x < 1 }); peak = Math.max(peak, w.player.y); });
    expect(types(w)).toContain('spring');
    expect(peak - 1).toBeGreaterThan(6);
  });

  it('collects coins and wins at the goal', () => {
    const w = createWorld(level(['PooG', '####']));
    runFor(3, () => { w.step(DT, { ...NO_INPUT, right: true }); return w.mode === 'won'; });
    expect(w.coins.every((c) => c.taken)).toBe(true);
    expect(w.mode).toBe('won');
  });

  it('closes the arena door, takes 5 stomps to beat the boss, then opens the exit', () => {
    const rows = [
      '..D..........E..',
      '..D..........E..',
      '..D..........E..',
      'P.D......K...E.G',
      '################',
    ];
    const w = createWorld(level(rows));
    runFor(1, () => { w.step(DT, { ...NO_INPUT, right: true }); return w.fightActive; });
    expect(w.fightActive).toBe(true);
    expect(w.grid[1][2]).toBe('X');

    let hits = 0;
    runFor(60, () => {
      // Hover the player above the boss and drop onto it each time it is vulnerable.
      const b = w.boss;
      const p = w.player;
      if (w.mode !== 'play') return false;
      p.x = b.x + b.w / 2 - p.w / 2;
      if (p.vy >= 0 && p.y < b.y + b.h + 0.3) { p.y = b.y + b.h + 0.5; p.vy = -1; p.onGround = false; }
      w.step(DT, NO_INPUT);
      hits += w.events.filter((e) => e.type === 'bossHit' || e.type === 'bossDefeated').length;
      w.events.length = 0;
      return b.state === 'dead';
    });
    expect(hits).toBe(BOSS_HP);
    expect(w.exitOpen).toBe(true);
    expect(w.grid[1][13]).toBe('.');
  });

  it('resets the boss and reopens the door when the player dies in the fight', () => {
    const w = createWorld(level(['P.D....K..E', '###########']));
    runFor(1, () => { w.step(DT, { ...NO_INPUT, right: true }); return w.fightActive; });
    w.boss.hp = 2;
    w.player.y = -10;
    runFor(1, () => { w.step(DT, NO_INPUT); return types(w).includes('respawn'); });
    expect(w.boss.hp).toBe(BOSS_HP);
    expect(w.fightActive).toBe(false);
    expect(w.grid[1][2]).toBe('D');
  });
});

describe('saws and ? blocks', () => {
  it('a saw on a rail moves between the rail ends and kills on touch', () => {
    const w = createWorld(level(['P.....=@==.', '###########']));
    const saw = w.saws[0];
    const xs = [];
    runFor(3, () => { w.step(DT, NO_INPUT); xs.push(saw.x); });
    expect(Math.min(...xs)).toBeCloseTo(6.5, 1);
    expect(Math.max(...xs)).toBeCloseTo(9.5, 1);

    const w2 = createWorld(level(['P..@', '####']));
    runFor(2, () => { w2.step(DT, { ...NO_INPUT, right: true }); return w2.mode === 'dying'; });
    expect(w2.mode).toBe('dying');
  });

  it('hitting a ? block from below uses it up and counts a coin', () => {
    const w = createWorld(level(['...', '.?.', '...', '.P.', '###']));
    runFor(1, (i) => { w.step(DT, { ...NO_INPUT, jump: true, jumpPressed: i === 0 }); return types(w).includes('block'); });
    expect(w.blocks[0].used).toBe(true);
    expect(w.grid[3][1]).toBe('U');
    expect(countCoins(w)).toEqual({ taken: 1, total: 1 });
  });
});

describe('attempt recorder', () => {
  it('splits attempts at checkpoints and deaths, in level order', () => {
    const w = createWorld(level(['P.C..^....G', '###########']));
    runFor(4, () => { w.step(DT, { ...NO_INPUT, right: true }); });
    // Walked into the spikes: one passed segment (start -> C), then deaths at section 0.
    const segs = w.recorder.segments;
    expect(segs[0]).toMatchObject({ section: -1, end: 'pass' });
    expect(segs[1]).toMatchObject({ section: 0, end: 'death' });
    expect(segs[0].frames.length).toBeGreaterThan(0);
    expect(segs[0].frames.length % 3).toBe(0);
  });

  it('ends with a win segment', () => {
    const w = createWorld(level(['P..G', '####']));
    runFor(2, () => { w.step(DT, { ...NO_INPUT, right: true }); return w.mode === 'won'; });
    expect(w.recorder.segments.at(-1)).toMatchObject({ section: -1, end: 'win' });
  });
});

describe('black hole portal', () => {
  it('holds the player at the spawn while the intro portal plays, then gives control', () => {
    const w = createWorld(level(['P.....', '######']), { intro: true });
    expect(w.mode).toBe('spawning');
    const x0 = w.player.x;
    runFor(PORTAL_SPAWN_TIME * 0.5, () => { w.step(DT, { ...NO_INPUT, right: true }); });
    expect(w.player.x).toBe(x0);
    runFor(PORTAL_SPAWN_TIME, () => { w.step(DT, { ...NO_INPUT, right: true }); });
    expect(w.mode).toBe('play');
    expect(w.player.x).toBeGreaterThan(x0);
  });

  it('pulls the player into the goal black hole before the level is won', () => {
    const w = createWorld(level(['....', 'P..G', '####']));
    runFor(1, () => { w.step(DT, { ...NO_INPUT, right: true }); return w.mode === 'absorbing'; });
    expect(w.mode).toBe('absorbing');
    expect(types(w)).toContain('absorbStart');
    runFor(PORTAL_ABSORB_TIME + 0.1, () => { w.step(DT, NO_INPUT); });
    expect(w.mode).toBe('won');
    const hole = w.goalPortal;
    expect(Math.hypot(w.player.x + w.player.w / 2 - hole.x, w.player.y + w.player.h / 2 - hole.y)).toBeLessThan(0.1);
  });
});

describe('star shield', () => {
  it('the star gives a shield that absorbs one enemy hit, then the next hit kills', () => {
    const w = createWorld(level(['P*..w......', '###########']));
    runFor(3, () => { w.step(DT, { ...NO_INPUT, right: true }); return types(w).includes('shieldBreak'); });
    expect(types(w)).toContain('star');
    expect(types(w)).toContain('shieldBreak');
    expect(w.mode).toBe('play');
    expect(w.shield).toBe(false);
    expect(w.deaths).toBe(0);
  });

  it('ignores more hits while the short invulnerability lasts', () => {
    const w = createWorld(level(['P.^^^^^^^^', '##########']));
    w.shield = true;
    runFor(SHIELD_INVULN * 0.8, () => { w.step(DT, { ...NO_INPUT, right: true }); });
    expect(w.deaths).toBe(0);
    expect(w.mode).toBe('play');
  });

  it('bounces the player up out of lava instead of killing', () => {
    const w = createWorld(level(['P.....', '#~~~~~']));
    w.shield = true;
    let peak = -Infinity;
    runFor(0.6, () => { w.step(DT, { ...NO_INPUT, right: true }); peak = Math.max(peak, w.player.vy); });
    expect(types(w)).toContain('shieldBreak');
    expect(peak).toBeGreaterThan(10);
  });

  it('does not save the player from falling out of the world', () => {
    const w = createWorld(level(['P..', '#..']));
    w.shield = true;
    runFor(3, () => { w.step(DT, { ...NO_INPUT, right: true }); return w.mode === 'dying'; });
    expect(w.mode).toBe('dying');
    expect(w.shield).toBe(true);
  });
});
