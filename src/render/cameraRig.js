import { ARENA_CAMERA_DISTANCE, CAMERA_DISTANCE, CAMERA_LOOKAHEAD } from '../config.js';

// Side camera that looks ahead in the direction of travel, so the player
// sees a gap or an enemy before reaching it. Locks onto the boss arena.
export function createCameraRig(camera, level) {
  const arena = findArena(level);
  const pos = { x: 9, y: 8.5, d: CAMERA_DISTANCE };
  let look = CAMERA_LOOKAHEAD;
  let lookDir = 1;
  let turnTimer = 0;
  let groundY = level.spawn.y;
  let focusX = level.spawn.x;
  let trauma = 0;

  return {
    shake(amount) {
      trauma = Math.min(1, trauma + amount);
    },
    snapTo(world) {
      const p = world.player;
      lookDir = 1;
      look = CAMERA_LOOKAHEAD;
      groundY = p.y;
      focusX = p.x;
      pos.x = Math.max(p.x + look, 9);
      pos.y = Math.max(p.y + 3, 8.5);
    },
    update(world, dt) {
      const p = world.player;
      const inArena = arena && (world.fightActive || (world.boss?.state === 'dead' && p.x < arena.right + 1 && p.x > arena.left));
      let tx;
      let ty;
      let td;
      if (inArena) {
        tx = arena.center;
        ty = arena.floor + 4.2;
        td = ARENA_CAMERA_DISTANCE;
      } else {
        // Look ahead only after moving one way for a moment; wall jumps flip
        // the facing on every bounce, so they never swing the camera.
        const onWall = p.sliding || p.wallLock > 0;
        const moving = Math.abs(p.vx) > 2 ? Math.sign(p.vx) : 0;
        if (!onWall && moving && moving !== lookDir) {
          turnTimer += dt;
          if (turnTimer > 0.25) { lookDir = moving; turnTimer = 0; }
        } else {
          turnTimer = 0;
        }
        look += ((onWall ? 0 : lookDir * CAMERA_LOOKAHEAD) - look) * (1 - Math.exp(-dt * 1.6));
        // Small dead zone: bouncing between close walls does not drag the camera.
        if (p.x > focusX + 1.2) focusX = p.x - 1.2;
        else if (p.x < focusX - 1.2) focusX = p.x + 1.2;
        tx = Math.max(focusX + look, 9);

        // Vertically, stay on the last ground; follow only past a normal jump or below that ground.
        if (p.onGround ?? true) groundY = p.y;
        ty = groundY + 3;
        if (p.y > groundY + 3.2) ty = p.y - 0.2;
        else if (p.y < groundY) ty = p.y + 3;
        ty = Math.max(ty, 8.5);
        td = CAMERA_DISTANCE;
      }
      const k = 1 - Math.exp(-dt * (inArena ? 3 : 5));
      pos.x += (tx - pos.x) * k;
      pos.y += (ty - pos.y) * (1 - Math.exp(-dt * 3));
      pos.d += (td - pos.d) * (1 - Math.exp(-dt * 2));

      trauma = Math.max(0, trauma - dt * 1.6);
      const s = trauma * trauma;
      const ox = (Math.random() - 0.5) * s * 0.9;
      const oy = (Math.random() - 0.5) * s * 0.9;
      camera.position.set(pos.x + ox, pos.y + 1.2 + oy, pos.d);
      camera.lookAt(pos.x + ox * 0.5, pos.y - 0.4 + oy * 0.5, 0);
      return pos;
    },
  };
}

function findArena(level) {
  const cols = (ch) => {
    const xs = [];
    level.grid.forEach((row, y) => row.forEach((c, x) => c === ch && xs.push({ x, y })));
    return xs;
  };
  const doors = cols('D');
  const exits = cols('E');
  if (!doors.length || !exits.length) return null;
  const left = Math.max(...doors.map((d) => d.x));
  const right = Math.min(...exits.map((d) => d.x));
  return { left, right, center: (left + right + 1) / 2, floor: Math.min(...doors.map((d) => d.y)) };
}
