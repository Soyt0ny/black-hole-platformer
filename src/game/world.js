import {
  FALL_DEATH_Y, PORTAL_ABSORB_TIME, PORTAL_CAPTURE_RADIUS, PORTAL_LIFT, PORTAL_SPAWN_TIME, RESPAWN_DELAY,
  SHIELD_INVULN, SHIELD_KNOCKBACK, SHOCK_SPEED, SPRING_VELOCITY, STOMP_BOUNCE, STOMP_BOUNCE_HELD,
} from '../config.js';
import { createBoss, bossIsHarmful, hitBoss, isBossVulnerable, resetBoss, updateBoss, wakeBoss } from '../entities/boss.js';
import { createEnemy, createMover, createSaw, resetEnemy, sawHits, updateEnemy, updateMover, updateSaw } from '../entities/enemies.js';
import { createPlayer, launchPlayer, updatePlayer } from '../entities/player.js';
import { isSolid, overlaps, tileAt } from '../physics/collide.js';
import { createRecorder } from './recorder.js';

function columnsOf(grid, ch) {
  const xs = new Set();
  grid.forEach((row) => row.forEach((c, x) => c === ch && xs.add(x)));
  return [...xs];
}

function replaceTiles(grid, from, to) {
  grid.forEach((row) => row.forEach((c, x) => c === from && (row[x] = to)));
}

// The whole simulation. It knows nothing about rendering or audio:
// it only pushes events that other modules read.
// With intro, the player first comes out of a black hole at the start.
export function createWorld(level, { intro = false } = {}) {
  const doorCols = columnsOf(level.grid, 'D');
  const w = {
    level,
    grid: level.grid.map((row) => row.slice()),
    time: 0,
    deaths: 0,
    mode: intro ? 'spawning' : 'play',
    dyingTimer: 0,
    portalTimer: intro ? PORTAL_SPAWN_TIME : 0,
    goalPortal: level.goal ? { x: level.goal.x + 0.5, y: level.goal.y + PORTAL_LIFT } : null,
    checkpointIndex: -1,
    player: createPlayer(level.spawn.x, level.spawn.y),
    enemies: level.enemies.map(createEnemy),
    movers: level.movers.map(createMover),
    saws: level.saws.map(createSaw),
    blocks: level.blocks.map((b) => ({ ...b, used: false, bump: 0 })),
    springs: level.springs.map((s) => ({ ...s, squash: 0 })),
    coins: level.coins.map((c) => ({ ...c, taken: false })),
    stars: level.stars.map((s) => ({ ...s, taken: false })),
    boss: level.boss ? createBoss(level.boss) : null,
    fightTriggerX: doorCols.length ? Math.max(...doorCols) + 2 : Infinity,
    fightActive: false,
    exitOpen: false,
    shield: false,
    invuln: 0,
    shockwaves: [],
    events: [],
    recorder: createRecorder(),
  };
  w.recorder.start(-1);
  if (intro) emit(w, 'portalOpen', centerX(w.player), w.player.y + 0.5);
  w.step = (dt, input) => step(w, dt, input);
  w.startAtCheckpoint = (i) => {
    w.checkpointIndex = Math.min(i, level.checkpoints.length - 1);
    respawn(w);
  };
  return w;
}

const emit = (w, type, x, y, extra) => w.events.push({ type, x, y, ...extra });

// Coins from '?' blocks count toward the same total as loose coins.
export function countCoins(w) {
  const used = w.blocks.filter((b) => b.used).length;
  return { taken: w.coins.filter((c) => c.taken).length + used, total: w.coins.length + w.blocks.length };
}
const centerX = (b) => b.x + b.w / 2;
const centerY = (b) => b.y + b.h / 2;

function die(w) {
  if (w.mode !== 'play') return;
  w.mode = 'dying';
  w.dyingTimer = RESPAWN_DELAY;
  w.deaths += 1;
  w.recorder.finish('death');
  emit(w, 'death', centerX(w.player), centerY(w.player));
}

// Any damage except falling out of the world goes through here, so the shield can absorb it.
function hurt(w) {
  if (w.mode !== 'play' || w.invuln > 0) return;
  if (!w.shield) {
    die(w);
    return;
  }
  w.shield = false;
  w.invuln = SHIELD_INVULN;
  launchPlayer(w.player, SHIELD_KNOCKBACK);
  emit(w, 'shieldBreak', centerX(w.player), centerY(w.player));
}

function respawn(w) {
  const cp = w.level.checkpoints[w.checkpointIndex] ?? w.level.spawn;
  w.player = createPlayer(cp.x, cp.y);
  w.enemies.forEach(resetEnemy);
  w.shockwaves = [];
  if (w.boss && w.boss.state !== 'dead') {
    resetBoss(w.boss);
    if (w.fightActive) {
      w.fightActive = false;
      replaceTiles(w.grid, 'X', 'D');
      emit(w, 'doorsOpen');
    }
  }
  w.mode = 'play';
  w.invuln = 0;
  w.recorder.start(w.checkpointIndex);
  emit(w, 'respawn', centerX(w.player), w.player.y);
}

function stompBounce(w, input) {
  launchPlayer(w.player, input.jump ? STOMP_BOUNCE_HELD : STOMP_BOUNCE);
}

const isStomp = (p, target) => p.vy < 0 && p.prevBottom >= target.y + target.h * 0.5;

function step(w, dt, input) {
  if (w.mode === 'won') return;
  w.time += dt;
  w.movers.forEach((m) => updateMover(m, dt));
  w.saws.forEach((s) => updateSaw(s, dt));
  w.blocks.forEach((b) => (b.bump = Math.max(0, b.bump - dt * 5)));
  w.enemies.forEach((e) => updateEnemy(e, dt, w.grid));
  w.springs.forEach((s) => (s.squash = Math.max(0, s.squash - dt * 4)));

  if (w.mode === 'dying') {
    w.dyingTimer -= dt;
    if (w.dyingTimer <= 0) respawn(w);
    return;
  }
  if (w.mode === 'spawning') {
    w.portalTimer -= dt;
    if (w.portalTimer <= 0) w.mode = 'play';
    return;
  }
  if (w.mode === 'absorbing') {
    absorb(w, dt);
    return;
  }

  const p = w.player;
  w.invuln = Math.max(0, w.invuln - dt);
  w.recorder.sample(p, dt);
  for (const e of updatePlayer(p, dt, input, w.grid, w.movers)) {
    if (e === 'bump') hitBlock(w, p.bump);
    else emit(w, e, centerX(p), p.y);
  }

  for (const s of w.springs) {
    if (p.vy <= 0 && overlaps(p, { x: s.x + 0.1, y: s.y, w: 0.8, h: 0.5 })) {
      launchPlayer(p, SPRING_VELOCITY);
      s.squash = 1;
      emit(w, 'spring', s.x + 0.5, s.y + 0.5);
    }
  }

  for (const c of w.coins) {
    if (!c.taken && Math.hypot(centerX(p) - c.x - 0.5, centerY(p) - c.y - 0.5) < 0.65) {
      c.taken = true;
      emit(w, 'coin', c.x + 0.5, c.y + 0.5);
    }
  }
  for (const s of w.stars) {
    if (!s.taken && Math.hypot(centerX(p) - s.x - 0.5, centerY(p) - s.y - 0.5) < 0.85) {
      s.taken = true;
      w.shield = true;
      emit(w, 'star', s.x + 0.5, s.y + 0.5);
    }
  }

  const cps = w.level.checkpoints;
  while (w.checkpointIndex + 1 < cps.length && p.x >= cps[w.checkpointIndex + 1].x) {
    w.checkpointIndex += 1;
    w.recorder.finish('pass');
    w.recorder.start(w.checkpointIndex);
    emit(w, 'checkpoint', cps[w.checkpointIndex].x + 0.5, cps[w.checkpointIndex].y, { index: w.checkpointIndex });
  }

  for (const e of w.enemies) {
    if (!e.alive || !overlaps(p, e)) continue;
    if (isStomp(p, e)) {
      e.alive = false;
      stompBounce(w, input);
      emit(w, 'stomp', centerX(e), e.y + e.h, { enemy: e.type });
    } else {
      hurt(w);
      if (w.mode !== 'play') return;
    }
  }

  if (w.boss) updateBossFight(w, dt, input);
  if (w.mode !== 'play') return;

  for (const s of w.shockwaves) {
    s.x += s.dir * SHOCK_SPEED * dt;
    const front = s.dir > 0 ? s.x + s.w : s.x;
    if (isSolid(tileAt(w.grid, Math.floor(front), Math.floor(s.y + 0.1)))) s.dead = true;
    else if (overlaps(p, s)) hurt(w);
  }
  w.shockwaves = w.shockwaves.filter((s) => !s.dead);

  if (p.y < FALL_DEATH_Y) die(w);
  else if (touchesHazard(w.grid, p) || w.saws.some((s) => sawHits(s, p))) hurt(w);

  const hole = w.goalPortal;
  if (w.mode === 'play' && hole && Math.hypot(centerX(p) - hole.x, centerY(p) - hole.y) < PORTAL_CAPTURE_RADIUS) {
    w.mode = 'absorbing';
    w.portalTimer = PORTAL_ABSORB_TIME;
    emit(w, 'absorbStart', hole.x, hole.y);
  }
}

// The black hole pulls the player into its center, then the level is won.
function absorb(w, dt) {
  const p = w.player;
  const hole = w.goalPortal;
  const k = 1 - Math.exp(-dt * 6);
  p.x += (hole.x - p.w / 2 - p.x) * k;
  p.y += (hole.y - p.h / 2 - p.y) * k;
  p.vx = 0;
  p.vy = 0;
  w.portalTimer -= dt;
  if (w.portalTimer <= 0) {
    w.mode = 'won';
    w.recorder.finish('win');
    emit(w, 'win', hole.x, hole.y);
  }
}

// 0 -> 1 progress of the current portal animation, for rendering.
export function portalProgress(w) {
  if (w.mode === 'spawning') return 1 - w.portalTimer / PORTAL_SPAWN_TIME;
  if (w.mode === 'absorbing') return 1 - w.portalTimer / PORTAL_ABSORB_TIME;
  return w.mode === 'won' ? 1 : 0;
}

function hitBlock(w, at) {
  const block = w.blocks.find((b) => b.x === at.x && b.y === at.y);
  if (!block || block.used) return;
  block.used = true;
  block.bump = 1;
  w.grid[at.y][at.x] = 'U';
  emit(w, 'block', at.x + 0.5, at.y + 1);
}

function updateBossFight(w, dt, input) {
  const b = w.boss;
  const p = w.player;
  if (!w.fightActive && b.state === 'sleep' && p.x > w.fightTriggerX) {
    w.fightActive = true;
    replaceTiles(w.grid, 'D', 'X');
    wakeBoss(b);
    emit(w, 'bossStart', centerX(b), b.y + b.h);
  }
  if (b.state === 'dead') return;

  for (const ev of updateBoss(b, dt, w.grid, p)) {
    if (ev.type === 'shockwave') w.shockwaves.push({ x: ev.x, y: ev.y, w: 0.6, h: 0.55, dir: ev.dir });
    else emit(w, ev.type, centerX(b), b.y);
  }

  if (!overlaps(p, b)) return;
  if (isStomp(p, b)) {
    stompBounce(w, input);
    if (isBossVulnerable(b)) {
      const result = hitBoss(b);
      emit(w, result, centerX(b), b.y + b.h, { hp: b.hp });
      if (result === 'bossDefeated') {
        w.fightActive = false;
        w.exitOpen = true;
        w.shockwaves = [];
        replaceTiles(w.grid, 'E', '.');
        emit(w, 'exitOpen');
      }
    } else {
      emit(w, 'bossBlock', centerX(b), b.y + b.h);
    }
  } else if (bossIsHarmful(b)) {
    hurt(w);
  }
}

// Spikes fill the lower half of their tile; lava fills most of its tile.
function touchesHazard(grid, p) {
  const box = { x: p.x + 0.12, y: p.y + 0.05, w: p.w - 0.24, h: p.h - 0.25 };
  const x0 = Math.floor(box.x), x1 = Math.floor(box.x + box.w);
  const y0 = Math.floor(box.y), y1 = Math.floor(box.y + box.h);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const ch = tileAt(grid, tx, ty);
      if (ch === '^' && overlaps(box, { x: tx + 0.1, y: ty, w: 0.8, h: 0.45 })) return true;
      if (ch === '~' && overlaps(box, { x: tx, y: ty, w: 1, h: 0.8 })) return true;
    }
  }
  return false;
}
