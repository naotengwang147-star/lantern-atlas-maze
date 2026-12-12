// Maze generation and route-finding: a carved perfect maze, lightly braided with
// loops so a wrong turn can be escaped, plus breadth-first paths for the player,
// the wisps, the click-to-walk tool and the screenshot autopilot.
import { DIRS, cellKey } from './config.js';
import { makeRandom } from './random.js';

export function makeCell(x, y) {
  return { x, y, walls: { n: true, e: true, s: true, w: true }, visited: false };
}

export function generateMaze(cols, rows, seed, braidChance) {
  const random = makeRandom(seed);
  const cells = [];
  for (let y = 0; y < rows; y += 1) {
    const row = [];
    for (let x = 0; x < cols; x += 1) row.push(makeCell(x, y));
    cells.push(row);
  }
  const inside = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows;
  const stack = [cells[0][0]];
  cells[0][0].visited = true;
  while (stack.length) {
    const current = stack[stack.length - 1];
    const options = DIRS
      .map((dir) => ({ dir, next: inside(current.x + dir.dx, current.y + dir.dy) ? cells[current.y + dir.dy][current.x + dir.dx] : null }))
      .filter((option) => option.next && !option.next.visited);
    if (!options.length) {
      stack.pop();
      continue;
    }
    const { dir, next } = random.pick(options);
    current.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
  // Braiding knocks out a few extra walls: loops reward bold routes and soften dead ends.
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const cell = cells[y][x];
      const deadEnd = DIRS.filter((dir) => !cell.walls[dir.wall]).length === 1;
      if (!deadEnd || !random.chance(braidChance * 4)) continue;
      const closed = DIRS.filter((dir) => cell.walls[dir.wall] && inside(x + dir.dx, y + dir.dy));
      if (!closed.length) continue;
      const dir = random.pick(closed);
      cell.walls[dir.wall] = false;
      cells[y + dir.dy][x + dir.dx].walls[dir.opposite] = false;
    }
  }
  return { cols, rows, cells, seed };
}

export function openNeighbours(maze, x, y, blocked = null) {
  const cell = maze.cells[y][x];
  const result = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
    if (blocked && blocked.has(cellKey(nx, ny))) continue;
    result.push({ x: nx, y: ny, dir });
  }
  return result;
}

export function findPath(maze, from, to, blocked = null) {
  if (from.x === to.x && from.y === to.y) return [{ x: from.x, y: from.y }];
  const queue = [{ x: from.x, y: from.y }];
  const cameFrom = new Map([[cellKey(from.x, from.y), null]]);
  while (queue.length) {
    const current = queue.shift();
    for (const next of openNeighbours(maze, current.x, current.y, blocked)) {
      const key = cellKey(next.x, next.y);
      if (cameFrom.has(key)) continue;
      cameFrom.set(key, current);
      if (next.x === to.x && next.y === to.y) {
        const path = [{ x: to.x, y: to.y }];
        let cursor = current;
        while (cursor) {
          path.unshift({ x: cursor.x, y: cursor.y });
          cursor = cameFrom.get(cellKey(cursor.x, cursor.y));
        }
        return path;
      }
      queue.push({ x: next.x, y: next.y });
    }
  }
  return null;
}

export function distanceMap(maze, from, blocked = null) {
  const distances = new Map([[cellKey(from.x, from.y), 0]]);
  const queue = [{ x: from.x, y: from.y }];
  while (queue.length) {
    const current = queue.shift();
    const here = distances.get(cellKey(current.x, current.y));
    for (const next of openNeighbours(maze, current.x, current.y, blocked)) {
      const key = cellKey(next.x, next.y);
      if (distances.has(key)) continue;
      distances.set(key, here + 1);
      queue.push({ x: next.x, y: next.y });
    }
  }
  return distances;
}

export function farthestCell(maze, from, blocked = null) {
  const distances = distanceMap(maze, from, blocked);
  let best = { x: from.x, y: from.y, distance: 0 };
  for (const [key, distance] of distances) {
    if (distance <= best.distance) continue;
    const [x, y] = key.split(',').map(Number);
    best = { x, y, distance };
  }
  return best;
}

export function deadEnds(maze) {
  const result = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const open = DIRS.filter((dir) => !maze.cells[y][x].walls[dir.wall]).length;
      if (open === 1) result.push({ x, y });
    }
  }
  return result;
}

export function pickSpread(maze, candidates, count, from, minGap) {
  const distances = distanceMap(maze, from);
  const ranked = candidates
    .map((cell) => ({ ...cell, distance: distances.get(cellKey(cell.x, cell.y)) ?? 0 }))
    .filter((cell) => cell.distance >= 6)
    .sort((a, b) => b.distance - a.distance);
  const chosen = [];
  for (const cell of ranked) {
    if (chosen.length >= count) break;
    if (chosen.some((other) => Math.abs(other.x - cell.x) + Math.abs(other.y - cell.y) < minGap)) continue;
    chosen.push({ x: cell.x, y: cell.y });
  }
  return chosen;
}
