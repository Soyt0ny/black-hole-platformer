# Event Horizon

A 2.5D platformer level made with Three.js. It is the digital version of the paper level from Activity 02. It mixes two references: the clear teaching and the stomp of Super Mario Bros., and the speed, the wall jump and the "every attempt at once" replay of Super Meat Boy.

The level teaches one mechanic without text: the **variable jump** (tap = short jump, hold = high jump). The **wall jump** (slide on a wall, press jump to leap off) is its surprise use, taught at the eureka section. The **stomp** is the only attack. There is still just move + one button.

## Controls

| Action | Keys |
|---|---|
| Move | `←` `→` or `A` `D` |
| Jump (hold for a higher jump) | `Space`, `↑` or `W` |
| Wall jump | push into a wall, then press jump |
| Restart the level | `R` |
| Mute | `M` |
| Pause / resume | `P` or `Esc` |

Beat the level and the end screen replays every attempt you made, all at the same time: each try is a ghost that dies where you died, like Super Meat Boy. Press `Space` to skip it.

## Run it

You need Node.js 20 or later.

```bash
npm install
npm run dev      # open the URL that Vite shows
npm test         # physics, parser and game rule tests
npm run build    # production build in dist/
```

## Edit the level

- **Level map:** `levels/level1.txt`. One character is one tile, and the legend is at the top of the file. Save the file and the browser reloads with the new level.
- **Physics and feel:** `src/config.js`. Gravity, jump strength, speed, coyote time, input buffer, enemy speed and boss HP are all in this one file.

Live demo examples:

- Make the jump higher: change `JUMP_VELOCITY` in `src/config.js`.
- Move an enemy: move its `w` in `levels/level1.txt`.
- Make the boss shorter: change `BOSS_HP`.

To start at a checkpoint (useful for testing and screenshots), add `?cp=N` to the URL. Use `?cp=0` to `?cp=5`.

## Level structure

Three visual zones (green meadow, sunset, lava cave) match the four teaching phases. You arrive through a black hole at the start, and leave through another at the goal.

| Section | What it teaches |
|---|---|
| 1. Introduction | Safe meadow. Steps, coin arcs that show the jump path, and `?` blocks you hit from below. |
| 2. Development | Pits, a slow walker (stomp it), saw blades (one on a rail), spikes and a fast walker. |
| 3. Eureka | A shaft too tall to jump out of. The only way up is to wall jump between its two walls. An optional alcove holds the star, guarded by a saw. |
| 4. Final test | Platforms over lava, a wall-jump chimney, then the boss in a sealed arena: 5 stomps, 3 patterns. Then climb to the black hole, which pulls you into the next level. |

## Project layout

```
levels/level1.txt     level map (data only)
src/config.js         all tuning constants
src/level/            text map -> level data
src/physics/          tile collisions
src/entities/         player (wall jump), enemies, saws, boss rules
src/game/             world simulation, input, attempt recorder
src/render/           Three.js scene, zones, models, camera, particles, replay
src/audio/            synthesized sound effects
src/ui/               HUD without text
test/                 Vitest tests
```

The simulation in `src/game`, `src/entities` and `src/physics` does not use Three.js. The tests run it without a browser.

## Deploy

`.github/workflows/pages.yml` runs the tests, builds the game and publishes it to GitHub Pages on each push to `main`. In the repository settings, set **Pages → Source** to **GitHub Actions**.

## Credits

See [CREDITS.md](CREDITS.md). All 3D models are CC0.
