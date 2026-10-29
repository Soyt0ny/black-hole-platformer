import { parseLevel } from '../src/level/parseLevel.js';

export const DT = 1 / 120;

export const NO_INPUT = { left: false, right: false, jump: false, jumpPressed: false };

export function level(rows) {
  return parseLevel(rows.join('\n'));
}

// Steps until predicate(world-ish state) is true or the time runs out.
export function runFor(seconds, fn) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) if (fn(i) === true) return i;
  return steps;
}
