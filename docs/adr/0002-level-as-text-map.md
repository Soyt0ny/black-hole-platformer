# 0002 — The level is a text map; rules live in code

**Status:** Accepted

## Context

The assignment requires the level to be data in a text map, separate from the game logic, so that we can change it live in class.

## Decision

`levels/level1.txt` holds one character per tile. The parser (`src/level/parseLevel.js`) splits the map into two parts:

- **Terrain**, which stays in the grid: ground, wall, platform, spikes, lava, doors.
- **Entities**, which become lists: player start, coins, enemies, spring, checkpoints, boss, crown.

Lines that start with `;` are comments. The file carries its own legend. An unknown character stops the game with its line and column, so a typo during a live edit is easy to find.

Behavior that a single character cannot express (enemy speed, mover amplitude, boss patterns) lives in `src/config.js`, not in the map.

## Alternatives

- **A Tiled/JSON map.** It is easier to draw with an editor, but you cannot read or edit it in seconds during a presentation.
- **Per-entity parameters in the map.** For example `w3` for a walker with speed 3. This makes the map harder to read, and the assignment asks for a simple legend.

## Consequences

- Moving an enemy or a platform is a one-character edit.
- Two enemies of the same letter always behave the same. A new behavior needs a new letter and a code change.
