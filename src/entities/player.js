import {
  AIR_ACCEL, COYOTE_TIME, FALL_GRAVITY_MULT, GRAVITY, GROUND_ACCEL, GROUND_DECEL,
  JUMP_BUFFER_TIME, JUMP_CUT, JUMP_VELOCITY, MAX_FALL_SPEED, MOVE_SPEED, PLAYER_H, PLAYER_W,
  WALL_COYOTE_TIME, WALL_JUMP_LOCK, WALL_JUMP_VX, WALL_JUMP_VY, WALL_SLIDE_SPEED,
} from '../config.js';
import { isSolid, moveX, moveY, tileAt } from '../physics/collide.js';

export function createPlayer(x, y) {
  return {
    x: x + 0.5 - PLAYER_W / 2,
    y,
    w: PLAYER_W,
    h: PLAYER_H,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: false,
    coyote: 0,
    jumpBuffer: 0,
    canCut: false,
    riding: null,
    prevBottom: y,
    wallDir: 0,
    wallCoyote: 0,
    wallLock: 0,
    sliding: false,
  };
}

function approach(v, target, step) {
  return v < target ? Math.min(v + step, target) : Math.max(v - step, target);
}

// -1 = wall on the left, 1 = wall on the right, 0 = no wall.
export function wallContact(p, grid) {
  const solidAt = (x) => [p.y + 0.15, p.y + p.h - 0.15].every((y) => isSolid(tileAt(grid, Math.floor(x), Math.floor(y))));
  const right = solidAt(p.x + p.w + 0.04);
  const left = solidAt(p.x - 0.04);
  if (left && right) return p.facing;
  return right ? 1 : left ? -1 : 0;
}

function jump(p, vy) {
  p.vy = vy;
  p.jumpBuffer = 0;
  p.coyote = 0;
  p.wallCoyote = 0;
  p.onGround = false;
  p.riding = null;
  p.canCut = true;
}

// One fixed physics step. Returns a list of event names.
export function updatePlayer(p, dt, input, grid, movers) {
  const events = [];
  if (p.riding) {
    p.x += p.riding.dx;
    p.y = p.riding.y + p.riding.h;
  }

  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const touching = p.onGround ? 0 : wallContact(p, grid);
  if (touching) {
    p.wallDir = touching;
    p.wallCoyote = WALL_COYOTE_TIME;
  } else {
    p.wallCoyote -= dt;
  }

  // Right after a wall jump, input is ignored for a moment so the jump pushes away.
  p.wallLock -= dt;
  if (p.wallLock <= 0) {
    const accel = !p.onGround ? AIR_ACCEL : dir === 0 ? GROUND_DECEL : GROUND_ACCEL;
    p.vx = approach(p.vx, dir * MOVE_SPEED, accel * dt);
    if (dir !== 0) p.facing = dir;
  }

  p.coyote = p.onGround ? COYOTE_TIME : p.coyote - dt;
  p.jumpBuffer = input.jumpPressed ? JUMP_BUFFER_TIME : p.jumpBuffer - dt;

  if (p.jumpBuffer > 0 && p.coyote > 0) {
    jump(p, JUMP_VELOCITY);
    events.push('jump');
  } else if (p.jumpBuffer > 0 && p.wallCoyote > 0) {
    jump(p, WALL_JUMP_VY);
    p.vx = -p.wallDir * WALL_JUMP_VX;
    p.facing = -p.wallDir;
    p.wallLock = WALL_JUMP_LOCK;
    events.push('wallJump');
  }
  if (p.canCut && !input.jump && p.vy > 0) {
    p.vy *= JUMP_CUT;
    p.canCut = false;
  }
  if (p.vy <= 0) p.canCut = false;

  const g = GRAVITY * (p.vy < 0 ? FALL_GRAVITY_MULT : 1);
  p.vy = Math.max(p.vy - g * dt, -MAX_FALL_SPEED);
  p.sliding = touching !== 0 && dir === touching && p.vy < 0;
  if (p.sliding) p.vy = Math.max(p.vy, -WALL_SLIDE_SPEED);

  p.prevBottom = p.y;
  if (moveX(p, p.vx * dt, grid)) p.vx = 0;
  const wasGround = p.onGround;
  const hit = moveY(p, p.vy * dt, grid, movers);
  p.onGround = hit === 'floor';
  if (hit) {
    if (p.onGround && !wasGround && p.vy < -6) events.push('land');
    if (hit === 'ceiling') events.push('bump');
    p.vy = 0;
  }
  return events;
}

// Launch upward from a spring or a stomp. Jump release does not cut it.
export function launchPlayer(p, vy) {
  p.vy = vy;
  p.onGround = false;
  p.riding = null;
  p.coyote = 0;
  p.canCut = false;
}
