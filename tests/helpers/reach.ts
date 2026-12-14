import type { ArenaLayout } from '../../src/sim/arenas';
import { ARENA_H, ARENA_W, RUNNER_RADIUS } from '../../src/sim/constants';
import { circleHitsRect, type Vec } from '../../src/sim/geometry';

const CELL = 10;

/**
 * Flood fill on a 10-unit grid: a cell is open when a Runner-sized circle at its centre hits no wall.
 * True when the cell holding `to` can be reached from the cell holding `from` through open cells (4-way).
 */
export function reachable(layout: ArenaLayout, from: Vec, to: Vec): boolean {
  const cols = Math.ceil(ARENA_W / CELL);
  const rows = Math.ceil(ARENA_H / CELL);
  const cellOf = (p: Vec) => [Math.floor(p.x / CELL), Math.floor(p.y / CELL)] as const;
  const open = (cx: number, cy: number) =>
    cx >= 0 && cy >= 0 && cx < cols && cy < rows &&
    !layout.walls.some(w => circleHitsRect({ x: cx * CELL + CELL / 2, y: cy * CELL + CELL / 2 }, RUNNER_RADIUS, w));

  const [sx, sy] = cellOf(from);
  const [tx, ty] = cellOf(to);
  if (!open(sx, sy) || !open(tx, ty)) return false;

  const seen = new Uint8Array(cols * rows);
  const queue: number[] = [sy * cols + sx];
  seen[sy * cols + sx] = 1;
  while (queue.length > 0) {
    const i = queue.pop()!;
    const cx = i % cols;
    const cy = (i - cx) / cols;
    if (cx === tx && cy === ty) return true;
    for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
      const j = ny * cols + nx;
      if (open(nx, ny) && !seen[j]) {
        seen[j] = 1;
        queue.push(j);
      }
    }
  }
  return false;
}
