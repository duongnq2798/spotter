import { TICK } from '../../src/sim/constants';
import { addPing, classifyTap } from '../../src/sim/pings';
import { buildRound } from '../../src/sim/round';
import { createWorld, stepWorld } from '../../src/sim/world';

test('tap near a sentry is danger, elsewhere go', () => {
  const w = createWorld(buildRound(4));
  const s = w.sentries[0].pos;
  expect(classifyTap(w, { x: s.x + 30, y: s.y })).toBe('danger');
  expect(classifyTap(w, { x: s.x + 200, y: s.y + 200 })).toBe('go');
});

test('at most 3 pings; the oldest goes first', () => {
  const w = createWorld(buildRound(4));
  [1, 2, 3, 4].forEach(i => addPing(w, { x: 100 * i, y: 450 }));
  expect(w.pings.map(p => p.pos.x)).toEqual([200, 300, 400]);
});

test('pings fade after 3 seconds, also while the round runs', () => {
  const w = createWorld(buildRound(4));
  addPing(w, { x: 800, y: 450 });
  for (let i = 0; i < 179; i++) stepWorld(w, { x: 0, y: 0 }, TICK);
  expect(w.pings).toHaveLength(1);
  stepWorld(w, { x: 0, y: 0 }, TICK);
  stepWorld(w, { x: 0, y: 0 }, TICK);
  expect(w.pings).toHaveLength(0);
});

test('a tap outside the arena is clamped inside', () => {
  const w = createWorld(buildRound(4));
  const p = addPing(w, { x: -50, y: 2000 });
  expect(p.pos).toEqual({ x: 0, y: 900 });
});

test('pings keep fading while the runner is frozen', () => {
  const w = createWorld(buildRound(4));
  addPing(w, { x: 800, y: 450 });
  w.runner.frozenFor = 1;
  stepWorld(w, { x: 0, y: 0 }, TICK);
  expect(w.pings[0].age).toBeCloseTo(TICK);
});
