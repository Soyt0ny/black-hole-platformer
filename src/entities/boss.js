import {
  BOSS_CHARGE_SPEED, BOSS_H, BOSS_HP, BOSS_INVULN, BOSS_LEAP_VY, BOSS_RECOVER, BOSS_STUN,
  BOSS_TELEGRAPH, BOSS_W, BOSS_WALK_SPEED, GRAVITY, MAX_FALL_SPEED,
} from '../config.js';
import { moveX, moveY } from '../physics/collide.js';

// Patterns by remaining HP: walk (5-4), leap + shockwaves (3-2), charge (1).
export const patternFor = (hp) => (hp >= 4 ? 'walk' : hp >= 2 ? 'leap' : 'charge');

export function createBoss(spec) {
  const boss = { x0: spec.x + 0.5 - BOSS_W / 2, y0: spec.y, w: BOSS_W, h: BOSS_H };
  resetBoss(boss);
  return boss;
}

export function resetBoss(b) {
  Object.assign(b, {
    x: b.x0, y: b.y0, vx: 0, vy: 0, hp: BOSS_HP, state: 'sleep', timer: 0,
    facing: -1, invuln: 0, onGround: true,
  });
}

export function isBossVulnerable(b) {
  return b.onGround && b.invuln <= 0 && ['walk', 'telegraph', 'recover', 'stunned'].includes(b.state);
}

// Boss contact hurts unless the boss is asleep, hurt or dead.
export const bossIsHarmful = (b) => !['sleep', 'roar', 'hurt', 'dead'].includes(b.state);

function setState(b, state, timer = 0) {
  b.state = state;
  b.timer = timer;
}

function nextPattern(b, player) {
  b.facing = player.x + player.w / 2 < b.x + b.w / 2 ? -1 : 1;
  const p = patternFor(b.hp);
  if (p === 'walk') setState(b, 'walk', 99);
  else if (p === 'leap') setState(b, 'walk', 1);
  else setState(b, 'telegraph', BOSS_TELEGRAPH + 0.2);
}

export function wakeBoss(b) {
  setState(b, 'roar', 1.2);
}

export function hitBoss(b) {
  b.hp -= 1;
  b.invuln = BOSS_INVULN;
  b.vx = 0;
  if (b.hp <= 0) {
    setState(b, 'dead');
    return 'bossDefeated';
  }
  setState(b, 'hurt', 0.6);
  return 'bossHit';
}

// Returns a list of events: {type: 'bossLand' | 'bossCrash' | 'shockwave', ...}.
export function updateBoss(b, dt, grid, player) {
  const events = [];
  if (b.state === 'sleep' || b.state === 'dead') return events;
  b.timer -= dt;
  b.invuln = Math.max(0, b.invuln - dt);
  const towardPlayer = player.x + player.w / 2 < b.x + b.w / 2 ? -1 : 1;

  switch (b.state) {
    case 'roar':
    case 'hurt':
      b.vx = 0;
      if (b.timer <= 0) nextPattern(b, player);
      break;
    case 'walk': {
      b.vx = b.facing * BOSS_WALK_SPEED[BOSS_HP - b.hp];
      if (b.timer <= 0) {
        b.facing = towardPlayer;
        setState(b, 'telegraph', BOSS_TELEGRAPH);
      }
      break;
    }
    case 'telegraph':
      b.vx = 0;
      b.facing = towardPlayer;
      if (b.timer <= 0) {
        if (patternFor(b.hp) === 'leap') {
          const air = (2 * BOSS_LEAP_VY) / GRAVITY;
          const dist = player.x + player.w / 2 - (b.x + b.w / 2);
          b.vx = Math.max(-9, Math.min(9, dist / air));
          b.vy = BOSS_LEAP_VY;
          b.onGround = false;
          setState(b, 'leap');
        } else {
          setState(b, 'charge');
        }
      }
      break;
    case 'charge':
      b.vx = b.facing * BOSS_CHARGE_SPEED;
      break;
    case 'recover':
    case 'stunned':
      b.vx = 0;
      if (b.timer <= 0) nextPattern(b, player);
      break;
  }

  if (moveX(b, b.vx * dt, grid)) {
    if (b.state === 'walk') b.facing *= -1;
    if (b.state === 'charge') {
      setState(b, 'stunned', BOSS_STUN);
      events.push({ type: 'bossCrash' });
    }
    b.vx = 0;
  }
  b.vy = Math.max(b.vy - GRAVITY * dt, -MAX_FALL_SPEED);
  const hit = moveY(b, b.vy * dt, grid);
  const landed = hit === 'floor' && !b.onGround;
  b.onGround = hit === 'floor';
  if (hit) b.vy = 0;

  if (landed && b.state === 'leap') {
    setState(b, 'recover', BOSS_RECOVER);
    events.push({ type: 'bossLand' });
    events.push({ type: 'shockwave', x: b.x - 0.6, y: b.y, dir: -1 });
    events.push({ type: 'shockwave', x: b.x + b.w, y: b.y, dir: 1 });
  }
  return events;
}
