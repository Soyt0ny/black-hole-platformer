import {
  FAST_WALKER_SPEED, FLYER_FREQ, FLYER_RANGE, GRAVITY, MAX_FALL_SPEED, MOVER_AMPLITUDE,
  MOVER_FREQ, SAW_RADIUS, SAW_SPEED, WALKER_SPEED,
} from '../config.js';
import { isFloor, moveX, moveY, tileAt } from '../physics/collide.js';

export function createEnemy(spec) {
  if (spec.type === 'flyer') {
    return { type: 'flyer', x0: spec.x + 0.1, y0: spec.y + 0.1, x: spec.x + 0.1, y: spec.y + 0.1, w: 0.8, h: 0.7, t: 0, facing: 1, alive: true };
  }
  const speed = spec.type === 'fastWalker' ? FAST_WALKER_SPEED : WALKER_SPEED;
  return { type: spec.type, x0: spec.x + 0.15, y0: spec.y, x: spec.x + 0.15, y: spec.y, w: 0.7, h: 0.9, vy: 0, speed, facing: -1, alive: true };
}

export function resetEnemy(e) {
  e.x = e.x0;
  e.y = e.y0;
  e.alive = true;
  e.t = 0;
  e.vy = 0;
  e.facing = e.type === 'flyer' ? 1 : -1;
}

export function updateEnemy(e, dt, grid) {
  if (!e.alive) return;
  if (e.type === 'flyer') {
    e.t += dt;
    const nx = e.x0 + Math.sin(e.t * FLYER_FREQ) * FLYER_RANGE;
    e.facing = nx >= e.x ? 1 : -1;
    e.x = nx;
    e.y = e.y0 + Math.sin(e.t * FLYER_FREQ * 2) * 0.35;
    return;
  }
  // Walkers turn around at walls and at ledges.
  const ahead = e.facing > 0 ? e.x + e.w + 0.05 : e.x - 0.05;
  const below = tileAt(grid, Math.floor(ahead), Math.floor(e.y - 0.05));
  if (moveX(e, e.facing * e.speed * dt, grid) || !isFloor(below)) e.facing *= -1;
  e.vy = Math.max(e.vy - GRAVITY * dt, -MAX_FALL_SPEED);
  if (moveY(e, e.vy * dt, grid)) e.vy = 0;
}

export function createMover(spec, index) {
  return { x: spec.x, y: spec.y + 0.6, y0: spec.y + 0.6, w: spec.w, h: 0.4, dx: 0, dy: 0, phase: index * 1.7, t: 0 };
}

export function updateMover(m, dt) {
  m.t += dt;
  const ny = m.y0 + Math.sin(m.t * MOVER_FREQ + m.phase) * MOVER_AMPLITUDE;
  m.dy = ny - m.y;
  m.y = ny;
}

export function createSaw(spec) {
  return { x: spec.x + 0.5, y: spec.y + 0.5, min: spec.min + 0.5, max: spec.max + 0.5, r: SAW_RADIUS, t: 0, angle: 0 };
}

// Saws on a rail go back and forth at a constant speed.
export function updateSaw(s, dt) {
  s.t += dt;
  s.angle += dt * 12;
  const len = s.max - s.min;
  if (len <= 0) return;
  const d = (s.t * SAW_SPEED) % (2 * len);
  s.x = s.min + (d < len ? d : 2 * len - d);
}

// The hit circle is a bit smaller than the drawn saw, to feel fair.
export function sawHits(s, box) {
  const cx = Math.max(box.x, Math.min(s.x, box.x + box.w));
  const cy = Math.max(box.y, Math.min(s.y, box.y + box.h));
  return Math.hypot(s.x - cx, s.y - cy) < s.r * 0.85;
}
