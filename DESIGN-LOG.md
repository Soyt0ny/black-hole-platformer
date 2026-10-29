# Design log: what I decided vs. what the AI wrote

The assignment allows an AI assistant if the designer makes the design decisions. This log separates the two parts, for the design rationale PDF.

## Decisions I made

| Decision | What I chose |
|---|---|
| Base design | A mix of the paper diorama (start zone, spikes, wall, purple floating platforms, lava, high goal platform) and the "First Jump" document (coin arcs, checkpoints). The diorama is a sketch, not a fixed layout. |
| Game feel | A mix of Super Mario Bros. (stomp, coins, `?` blocks, a boss, a friendly tone) and Super Meat Boy (high speed, wall jump, cheap death and respawn, saw blades, the "every attempt at once" replay). |
| Characters | Replace the diorama figures with new characters. |
| Core mechanic | Variable jump + stomp. The wall jump is the jump's surprise use and shares the jump button, so it is still move + one action. |
| Learning structure | Introduction → Development → Eureka (wall jump) → Final test. Three visual zones (meadow, sunset, lava cave) match the phases. |
| Difficulty | Short rooms with many checkpoints and a fast respawn, so a harder, faster level stays fair. |
| Boss arena | The arena must be closed: with wall jumps, the player could climb out over its walls. |
| Start and goal | A black hole drops the player at the spawn, and another one at the goal pulls the player in to go to the next level. |
| Wall-jump spacing | The walls of the shaft and the lava chimney were too close; the player bounced. They are now 4 tiles apart. |
| Boss | A final boss that dies only from stomps: 5 stomps, 3 patterns. |
| 3D approach | 2.5D: 3D look, 2D gameplay plane. |
| Tool | Three.js with Vite and plain JavaScript. GitHub Pages for the link. |
| Art | External 3D models (.glb) with a grass-blocks-and-lava theme. |
| Extra feel | Particles, squash & stretch, camera look-ahead and shake, synthesized sound, parallax, lights and glow. |
| On-screen text | Title and end screens only. The HUD uses shapes, not words. |
| Language | Everything in English. |

## What I asked the AI for

- Interview me about the design before it writes code.
- Write the code: parser, physics, enemies, boss, rendering, sound, HUD and tests.
- Find free 3D models with a clear license.
- Prepare the repository, README and deploy workflow.

## What the AI proposed (review and change if you disagree)

| Proposal | Where to change it |
|---|---|
| Exact tile layout of all four sections | `levels/level1.txt` |
| All physics numbers (jump 15, gravity 38, speed 10, coyote 0.1 s, buffer 0.12 s) | `src/config.js` |
| Wall slide 3 u/s, wall jump 9.5 across and 14 up, with a short input lock | `src/config.js`, `src/entities/player.js` |
| The eureka shaft is taller than any jump, so only a wall jump climbs it. A test loads the real level and climbs it with a bot. | `levels/level1.txt`, `test/physics.test.js` |
| Every attempt is recorded and replayed at the end as ghosts | `src/game/recorder.js`, `src/render/replay.js` |
| Arena sealed with a brick ceiling; door and exit reach it. A test checks this. | `levels/level1.txt`, `test/parseLevel.test.js` |
| The lava chimney has a floor at the pillar height, so you walk in and then climb. A bot test climbs it. | `levels/level1.txt`, `test/physics.test.js` |
| Black hole timing: 1 s to come out at the start, 1.3 s to be pulled in at the goal | `src/config.js` (`PORTAL_*`) |
| The boss is a giant red version of the walker robot, so it reads as "the enemy you already know how to stomp" | `src/render/actors.js` |
| Boss patterns by HP: walk (5–4), leap + shockwaves (3–2), charge into the wall (1). Vulnerable only on the ground, and it glows. | `src/entities/boss.js`, `src/config.js` |
| A boss death resets the boss to full HP and reopens the door | `src/game/world.js` |
| Coins stay collected after a death; enemies come back | `src/game/world.js` |
| Purple platforms with an orange glow under them, and a smiling sun, as references to the diorama | `src/render/levelView.js`, `src/render/stage.js` |
| The camera looks 3.5 tiles ahead and locks onto the arena during the boss fight | `src/render/cameraRig.js`, `src/config.js` |
| A short freeze (hit-stop) on stomps and boss hits | `src/main.js` |

## Digital guidance tools used (for the rationale)

- **Color and contrast:** coins and the star glow. Spikes and saws are metal with a red hub. Lava is bright orange. `?` blocks are gold. The boss glows yellow only when a stomp can hurt it. Each zone has its own palette, sky and fog.
- **Motion:** walkers patrol, the flyer waves, and saws spin before the player reaches them. The boss crouches (telegraph) before it leaps or charges.
- **Sound:** jump, wall jump, land, coin, `?` block, star, stomp, death, checkpoint, and boss sounds. All synthesized.
- **Camera:** look-ahead in the walking direction. A wider, fixed view of the boss arena.
- **Forgiveness:** coyote time (0.1 s), wall coyote time (0.08 s), input buffer (0.12 s), respawn in 0.25 s at the last checkpoint.

## Still to do (by me)

- A real playtest with someone who has not seen the level. Observe in silence and take notes.
- Measure a full run. It must take less than 2 minutes. If it is too long, lower `BOSS_HP` or shorten a section.
- Screenshots, a video (max. 2 min) and the rationale PDF.
