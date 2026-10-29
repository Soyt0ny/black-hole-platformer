import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseLevel } from '../src/level/parseLevel.js';

describe('parseLevel', () => {
  it('flips rows so y = 0 is the bottom and pulls entities out of the grid', () => {
    const level = parseLevel(['; comment', '..o.', 'P.w.', '####'].join('\n'));
    expect(level.width).toBe(4);
    expect(level.height).toBe(3);
    expect(level.grid[0].join('')).toBe('####');
    expect(level.spawn).toEqual({ x: 0, y: 1 });
    expect(level.coins).toEqual([{ x: 2, y: 2 }]);
    expect(level.enemies).toEqual([{ type: 'walker', x: 2, y: 1 }]);
    expect(level.grid[1].join('')).toBe('....');
  });

  it('pads short rows and joins touching M tiles into one mover', () => {
    const level = parseLevel(['P', '.MMM.M', '######'].join('\n'));
    expect(level.grid[2]).toHaveLength(6);
    expect(level.movers).toEqual([{ x: 1, y: 1, w: 3 }, { x: 5, y: 1, w: 1 }]);
  });

  it('names the line and column of an unknown symbol', () => {
    expect(() => parseLevel('P\n#$#')).toThrow(/'\$' at line 2, column 2/);
  });

  it('needs a player start', () => {
    expect(() => parseLevel('###')).toThrow(/player start/);
  });
});

describe('level1.txt', () => {
  const level = parseLevel(readFileSync(new URL('../levels/level1.txt', import.meta.url), 'utf8'));

  it('has every element the level design needs', () => {
    expect(level.goal).not.toBeNull();
    expect(level.boss).not.toBeNull();
    expect(level.checkpoints.length).toBeGreaterThanOrEqual(6);
    expect(level.saws.length).toBeGreaterThanOrEqual(3);
    expect(level.blocks.length).toBeGreaterThanOrEqual(3);
    expect(level.stars).toHaveLength(1);
    expect(level.coins.length).toBeGreaterThan(20);
    const types = new Set(level.enemies.map((e) => e.type));
    expect(types).toEqual(new Set(['walker', 'fastWalker', 'flyer']));
  });

  it('seals the boss arena: door and exit reach a ceiling, so wall jumps cannot escape', () => {
    const cols = (ch) => [...new Set(level.grid.flatMap((row, y) => row.map((c, x) => (c === ch ? x : -1))).filter((x) => x >= 0))];
    const [door] = cols('D');
    const [exit] = cols('E');
    const top = (x, ch) => Math.max(...level.grid.map((row, y) => (row[x] === ch ? y : -1)));
    const ceilingY = top(door, 'D') + 1;
    for (let x = door; x <= exit; x++) expect(level.grid[ceilingY][x], `ceiling at column ${x}`).toBe('B');
    expect(top(exit, 'E') + 1).toBe(ceilingY);
  });

  it('keeps the start zone safe: no hazard or enemy in the first 25 columns', () => {
    const hazards = level.grid.flatMap((row) => row.slice(0, 25)).filter((c) => c === '^' || c === '~');
    expect(hazards).toHaveLength(0);
    expect(level.enemies.filter((e) => e.x < 25)).toHaveLength(0);
  });
});

describe('saw rails', () => {
  it('gives a railed saw its rail ends and leaves a lone saw still', () => {
    const level = parseLevel(['P.==@=..@.', '##########'].join('\n'));
    expect(level.saws).toEqual([{ x: 4, y: 1, min: 2, max: 5 }, { x: 8, y: 1, min: 8, max: 8 }]);
    expect(level.grid[1].join('')).toBe('..====....');
  });
});
