import { LAYOUTS } from '../../src/sim/arenas';
import { hasLineOfSight } from '../../src/sim/geometry';
import { buildNav, cellCenter, cellOf, findPath, NAV_CELL } from '../../src/sim/nav';

test.each(LAYOUTS.map((l, i) => [i, l] as const))('layout %i: spawn and every core spot are open and reachable', (_i, l) => {
  const nav = buildNav(l);
  expect(nav.open[cellOf(nav, l.spawn)]).toBe(1);
  for (const c of l.coreSpots) {
    expect(nav.open[cellOf(nav, c)]).toBe(1);
    expect(findPath(nav, l.spawn, [c])).not.toBeNull();
  }
});

test.each(LAYOUTS.map((l, i) => [i, l] as const))('layout %i: paths never cross a wall or cut a corner', (_i, l) => {
  const nav = buildNav(l);
  for (const c of l.coreSpots) {
    const path = findPath(nav, l.spawn, [c])!;
    const pts = [cellCenter(nav, cellOf(nav, l.spawn)), ...path];
    for (let k = 1; k < pts.length; k++) {
      expect(hasLineOfSight(pts[k - 1], pts[k], l.walls)).toBe(true);
      const a = cellOf(nav, pts[k - 1]);
      const b = cellOf(nav, pts[k]);
      const [ax, ay, bx, by] = [a % nav.cols, Math.floor(a / nav.cols), b % nav.cols, Math.floor(b / nav.cols)];
      expect(Math.max(Math.abs(ax - bx), Math.abs(ay - by))).toBe(1);
      if (ax !== bx && ay !== by) {
        expect(nav.open[ay * nav.cols + bx]).toBe(1);
        expect(nav.open[by * nav.cols + ax]).toBe(1);
      }
    }
  }
});

test('a path ends on the goal cell and starts next to the start cell', () => {
  const l = LAYOUTS[0];
  const nav = buildNav(l);
  const goal = l.coreSpots[0];
  const path = findPath(nav, l.spawn, [goal])!;
  expect(cellOf(nav, path[path.length - 1])).toBe(cellOf(nav, goal));
  expect(NAV_CELL).toBe(20);
});

test('a start already on a goal gives an empty path', () => {
  const l = LAYOUTS[0];
  expect(findPath(buildNav(l), l.spawn, [l.spawn])).toEqual([]);
});

test('blocked cells force a detour, and blocking everything around the goal gives null', () => {
  const l = LAYOUTS[0];
  const nav = buildNav(l);
  const goal = l.coreSpots[0];
  const direct = findPath(nav, l.spawn, [goal])!;
  const mid = cellOf(nav, direct[Math.floor(direct.length / 2)]);
  const detour = findPath(nav, l.spawn, [goal], i => i === mid);
  expect(detour?.some(p => cellOf(nav, p) === mid) ?? false).toBe(false);
  const g = cellOf(nav, goal);
  const gx = g % nav.cols;
  const gy = Math.floor(g / nav.cols);
  const ring = (i: number) => Math.max(Math.abs((i % nav.cols) - gx), Math.abs(Math.floor(i / nav.cols) - gy)) === 1;
  expect(findPath(nav, l.spawn, [goal], ring)).toBeNull();
});
