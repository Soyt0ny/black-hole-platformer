const SAMPLE_EVERY = 1 / 30;

// Records every attempt, split at checkpoints, so the end screen can replay
// all attempts of a section at the same time.
// A segment is { section, frames: [x, y, facing, ...], end: 'death' | 'pass' | 'win' }.
export function createRecorder() {
  const segments = [];
  let current = null;
  let clock = 0;

  const start = (section) => {
    current = { section, frames: [], end: null };
    clock = SAMPLE_EVERY;
  };
  const finish = (end) => {
    if (!current) return;
    current.end = end;
    segments.push(current);
    current = null;
  };

  return {
    segments,
    start,
    finish,
    sample(player, dt) {
      if (!current) return;
      clock += dt;
      if (clock < SAMPLE_EVERY) return;
      clock -= SAMPLE_EVERY;
      current.frames.push(player.x + player.w / 2, player.y, player.facing);
    },
  };
}

export const REPLAY_SAMPLE_RATE = 1 / SAMPLE_EVERY;

// Groups segments by section, in level order.
export function replaySections(segments) {
  const bySection = new Map();
  for (const s of segments) {
    if (!bySection.has(s.section)) bySection.set(s.section, []);
    bySection.get(s.section).push(s);
  }
  return [...bySection.entries()].sort((a, b) => a[0] - b[0]).map(([, list]) => list);
}
