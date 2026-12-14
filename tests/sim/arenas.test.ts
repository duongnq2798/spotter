import { LAYOUTS } from '../../src/sim/arenas';
import { RUNNER_RADIUS } from '../../src/sim/constants';
import { circleHitsRect, hasLineOfSight } from '../../src/sim/geometry';
import { buildRound } from '../../src/sim/round';
import { reachable } from '../helpers/reach';

test.each(LAYOUTS.map((l, i) => [i, l] as const))('layout %i is sound', (_i, l) => {
  expect(l.walls.some(w => circleHitsRect(l.spawn, RUNNER_RADIUS, w))).toBe(false);
  for (const c of l.coreSpots) expect(reachable(l, l.spawn, c)).toBe(true);
  expect(l.sentryRoutes.length).toBeGreaterThanOrEqual(4);
  expect(l.coreSpots.length).toBeGreaterThanOrEqual(12);
  for (const route of l.sentryRoutes)
    route.forEach((p, k) => expect(hasLineOfSight(p, route[(k + 1) % route.length], l.walls)).toBe(true));
});

test('buildRound is deterministic and uses more than one layout', () => {
  expect(buildRound(7)).toEqual(buildRound(7));
  expect(new Set([...Array(20).keys()].map(s => buildRound(s).layoutIndex)).size).toBeGreaterThan(1);
});
