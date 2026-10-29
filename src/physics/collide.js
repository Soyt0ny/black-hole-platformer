const EPS = 1e-6;

// 'X' is an arena door after it closes. 'U' is a used '?' block.
const SOLID = new Set(['#', 'B', 'E', 'X', '?', 'U']);

export function tileAt(grid, tx, ty) {
  if (ty < 0 || ty >= grid.length) return '.';
  const row = grid[ty];
  if (tx < 0 || tx >= row.length) return '#';
  return row[tx];
}

export const isSolid = (ch) => SOLID.has(ch);
export const isFloor = (ch) => SOLID.has(ch) || ch === '-';

export function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Moves a box {x, y, w, h} on the X axis and stops it at solid tiles.
export function moveX(body, dx, grid) {
  body.x += dx;
  const y0 = Math.floor(body.y + EPS);
  const y1 = Math.floor(body.y + body.h - EPS);
  if (dx > 0) {
    const tx = Math.floor(body.x + body.w - EPS);
    for (let ty = y0; ty <= y1; ty++) {
      if (isSolid(tileAt(grid, tx, ty))) {
        body.x = tx - body.w;
        return true;
      }
    }
  } else if (dx < 0) {
    const tx = Math.floor(body.x + EPS);
    for (let ty = y0; ty <= y1; ty++) {
      if (isSolid(tileAt(grid, tx, ty))) {
        body.x = tx + 1;
        return true;
      }
    }
  }
  return false;
}

// Moves a box on the Y axis. One-way tiles and movers only stop a falling box
// that started above them. Returns 'floor', 'ceiling' or null; sets body.riding.
export function moveY(body, dy, grid, movers = []) {
  const prevBottom = body.y;
  body.y += dy;
  body.riding = null;
  const x0 = Math.floor(body.x + EPS);
  const x1 = Math.floor(body.x + body.w - EPS);

  if (dy < 0) {
    const ty = Math.floor(body.y + EPS);
    for (let tx = x0; tx <= x1; tx++) {
      const ch = tileAt(grid, tx, ty);
      if (isSolid(ch) || (ch === '-' && prevBottom >= ty + 1 - 0.02)) {
        body.y = ty + 1;
        return 'floor';
      }
    }
    for (const m of movers) {
      const top = m.y + m.h;
      if (body.x < m.x + m.w && body.x + body.w > m.x && prevBottom >= top - 0.05 && body.y <= top) {
        body.y = top;
        body.riding = m;
        return 'floor';
      }
    }
  } else if (dy > 0) {
    const ty = Math.floor(body.y + body.h - EPS);
    const center = Math.floor(body.x + body.w / 2);
    const hits = [];
    for (let tx = x0; tx <= x1; tx++) if (isSolid(tileAt(grid, tx, ty))) hits.push(tx);
    if (hits.length) {
      body.y = ty - body.h;
      body.bump = { x: hits.includes(center) ? center : hits[0], y: ty };
      return 'ceiling';
    }
  }
  return null;
}
