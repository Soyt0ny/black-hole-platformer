# 0001 — 2.5D: 2D tile physics, 3D rendering

**Status:** Accepted

## Context

The assignment asks for a platformer level with simple controls (left/right + one action) that you can finish in under 2 minutes. We chose Three.js, which has no physics engine and no 2D platformer tools.

## Decision

The game logic runs on a flat 2D tile grid with AABB collisions. Three.js only draws the result in 3D, with a side camera. The simulation (`src/game`, `src/entities`, `src/physics`) does not import Three.js.

## Alternatives

- **Full 3D movement with depth.** This does not fit "left/right + one action", it makes jumps harder to read, and it moves away from the paper level.
- **A 3D physics engine (cannon-es, Rapier).** Platformer feel (variable jump, coyote time, one-way platforms) is hard to get from a rigid-body engine. Also, it is more code to explain in class.

## Consequences

- The jump feel is fully under our control, and every value is a constant in `src/config.js`.
- The simulation is testable without a browser (`npm test`).
- Depth is decoration only. Nothing in the game can move toward or away from the camera.
