# 0003 — Wall jump is the eureka; it stays on the jump button

**Status:** Accepted (supersedes the spring eureka in 0002's level notes)

## Context

The level mixes Super Mario Bros. and Super Meat Boy. Super Meat Boy's core move is the wall jump. The assignment allows only move + one action, and asks us to keep the Activity 02 core mechanic (the jump) or justify a change.

## Decision

The core mechanic stays the jump. The wall jump is the jump's surprise use, and it shares the jump button: the player slides on a wall and presses jump to leap off. The eureka section is a shaft taller than any jump; the only way up is to wall jump between its two walls. The spring is removed.

Wall-jump feel is agile (Super Meat Boy style): a slow slide, and a strong up-and-away leap. Right after a wall jump, horizontal input is locked for `WALL_JUMP_LOCK` seconds so the jump truly pushes away from the wall. A short wall coyote time makes it forgiving.

## Alternatives

- **Keep the spring as the eureka.** It works, but a wall jump teaches a reusable skill, while a spring is a one-use object. The final section reuses the wall jump (a chimney over lava); a spring would not carry forward.
- **Make wall jump a second button.** This breaks the "move + one action" rule.
- **Teach wall jump from the start.** This would change the Activity 02 core mechanic, which the assignment discourages.

## Consequences

- The eureka is a skill the player keeps using, not a gadget.
- A unit test loads the real level, confirms the shaft is taller than a full jump, and confirms a bot can climb it by wall-jumping. If a map edit makes the shaft unbeatable, the test fails.
- High air speed plus wall jump makes the level fast and a bit harder, which fits the Super Meat Boy half. Short rooms with frequent checkpoints keep deaths cheap.
