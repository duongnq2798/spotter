import type { ArenaLayout } from './arenas';
import { ARENA_H, ARENA_W, RUNNER_RADIUS } from './constants';
import { circleHitsRect, type Vec } from './geometry';

/** Size of one navigation cell in arena units. */
export const NAV_CELL = 20;

/** Extra room around the Runner when deciding whether a cell is open, so paths keep off the walls. */
const WALL_MARGIN = 5;

/** A grid over the arena: `open[i]` is 1 when a Runner-sized circle (plus a small margin) at cell `i`'s centre hits no wall. */
export interface Nav {
  cols: number;
  rows: number;
  open: Uint8Array;
}

export function cellCenter(nav: Nav, i: number): Vec {
  return { x: (i % nav.cols) * NAV_CELL + NAV_CELL / 2, y: Math.floor(i / nav.cols) * NAV_CELL + NAV_CELL / 2 };
}

/** The cell holding `p`, clamped into the grid. */
export function cellOf(nav: Nav, p: Vec): number {
  const cx = Math.min(nav.cols - 1, Math.max(0, Math.floor(p.x / NAV_CELL)));
  const cy = Math.min(nav.rows - 1, Math.max(0, Math.floor(p.y / NAV_CELL)));
  return cy * nav.cols + cx;
}

export function buildNav(layout: ArenaLayout): Nav {
  const cols = Math.ceil(ARENA_W / NAV_CELL);
  const rows = Math.ceil(ARENA_H / NAV_CELL);
  const nav: Nav = { cols, rows, open: new Uint8Array(cols * rows) };
  for (let i = 0; i < nav.open.length; i++) {
    const c = cellCenter(nav, i);
    nav.open[i] = layout.walls.some(w => circleHitsRect(c, RUNNER_RADIUS + WALL_MARGIN, w)) ? 0 : 1;
  }
  return nav;
}

const STEPS = [
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
] as const;

/**
 * Breadth-first search, 8-way, with no diagonal step past a closed cell. `blocked(i)` closes extra cells (the start
 * is never closed). Returns the cell centres from the cell after the start to the first goal cell reached, `[]`
 * when the start is already on a goal, or null when no goal can be reached.
 */
export function findPath(nav: Nav, from: Vec, goals: readonly Vec[], blocked?: (i: number) => boolean): Vec[] | null {
  const start = cellOf(nav, from);
  const goalCells = new Set(goals.map(g => cellOf(nav, g)));
  if (goalCells.has(start)) return [];
  const passable = (i: number) => nav.open[i] === 1 && !(blocked?.(i) ?? false);
  const prev = new Int32Array(nav.open.length).fill(-1);
  prev[start] = start;
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    const x = i % nav.cols;
    const y = (i - x) / nav.cols;
    for (const [dx, dy] of STEPS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= nav.cols || ny >= nav.rows) continue;
      const n = ny * nav.cols + nx;
      if (prev[n] !== -1 || !passable(n)) continue;
      if (dx !== 0 && dy !== 0 && (!passable(y * nav.cols + nx) || !passable(ny * nav.cols + x))) continue;
      prev[n] = i;
      if (goalCells.has(n)) {
        const path: Vec[] = [];
        for (let j = n; j !== start; j = prev[j]) path.push(cellCenter(nav, j));
        return path.reverse();
      }
      queue.push(n);
    }
  }
  return null;
}
