const TERRAIN = new Set(['.', '#', 'B', '-', '^', '~', 'D', 'E', '?', '=']);
const ENTITIES = new Set(['P', 'C', 'o', '*', 'S', 'G', 'w', 'W', 'f', 'K', 'M', '@']);

// Turns the text map into data. grid[y][x], y = 0 is the bottom row.
export function parseLevel(text) {
  const rows = text
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '' && !line.startsWith(';'))
    .map((line) => line.trimEnd());
  if (rows.length === 0) throw new Error('Level map is empty');

  const width = Math.max(...rows.map((r) => r.length));
  const height = rows.length;
  const grid = [];
  const level = {
    width,
    height,
    grid,
    spawn: null,
    goal: null,
    boss: null,
    checkpoints: [],
    coins: [],
    stars: [],
    springs: [],
    enemies: [],
    movers: [],
    saws: [],
    blocks: [],
  };

  for (let r = 0; r < height; r++) {
    const y = height - 1 - r;
    const line = rows[r].padEnd(width, '.');
    const out = [];
    let moverStart = -1;
    for (let x = 0; x <= width; x++) {
      const ch = x < width ? line[x] : '.';
      if (ch === 'M') {
        if (moverStart < 0) moverStart = x;
      } else if (moverStart >= 0) {
        level.movers.push({ x: moverStart, y, w: x - moverStart });
        moverStart = -1;
      }
      if (x === width) break;

      if (TERRAIN.has(ch)) {
        out.push(ch);
        if (ch === '?') level.blocks.push({ x, y });
        continue;
      }
      if (!ENTITIES.has(ch)) {
        throw new Error(`Unknown map symbol '${ch}' at line ${r + 1}, column ${x + 1}`);
      }
      out.push(ch === '@' ? '=' : '.');
      const at = { x, y };
      if (ch === 'P') level.spawn = at;
      else if (ch === 'G') level.goal = at;
      else if (ch === 'K') level.boss = at;
      else if (ch === 'C') level.checkpoints.push(at);
      else if (ch === 'o') level.coins.push(at);
      else if (ch === '*') level.stars.push(at);
      else if (ch === 'S') level.springs.push(at);
      else if (ch === 'w') level.enemies.push({ type: 'walker', ...at });
      else if (ch === 'W') level.enemies.push({ type: 'fastWalker', ...at });
      else if (ch === 'f') level.enemies.push({ type: 'flyer', ...at });
      else if (ch === '@') level.saws.push(at);
    }
    grid[y] = out;
  }

  // A saw on a rail ('=') moves along the whole rail; a saw alone stays still.
  for (const saw of level.saws) {
    const row = grid[saw.y];
    let min = saw.x;
    let max = saw.x;
    while (row[min - 1] === '=') min -= 1;
    while (row[max + 1] === '=') max += 1;
    if (min === max) row[saw.x] = '.';
    Object.assign(saw, { min, max });
  }

  if (!level.spawn) throw new Error("Level map has no player start 'P'");
  level.checkpoints.sort((a, b) => a.x - b.x);
  return level;
}
