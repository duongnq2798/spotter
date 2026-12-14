import { FREEZE_SECONDS, LIVES, TICK } from '../../src/sim/constants';
import { dist, type Rect } from '../../src/sim/geometry';
import { buildRound } from '../../src/sim/round';
import { createWorld, stepWorld, type World } from '../../src/sim/world';

/**
 * A world with no walls and no cores, one sentry held still at (400, 450) facing east (a one-point route),
 * and the runner at `runnerAt`. Only the walls passed in are added back.
 */
function sightWorld(runnerAt = { x: 500, y: 450 }, walls: Rect[] = []): World {
  const w = createWorld(buildRound(5));
  w.setup.layout.walls = walls;
  w.cores = [];
  const route = w.setup.layout.sentryRoutes.push([{ x: 400, y: 450 }]) - 1;
  w.sentries = [{ pos: { x: 400, y: 450 }, facing: 0, route, next: 0 }];
  w.runner.pos = { ...runnerAt };
  return w;
}

const still = { x: 0, y: 0 };

test('collecting a core scores and keeps 3 cores, the new one far away', () => {
  const w = createWorld(buildRound(1));
  w.runner.pos = { ...w.cores[0] };
  const ev = stepWorld(w, { x: 0, y: 0 }, TICK);
  expect(w.score).toBe(1);
  expect(ev[0].type).toBe('core');
  expect(w.cores).toHaveLength(3);
  expect(dist(w.cores[2], w.runner.pos)).toBeGreaterThanOrEqual(300);
});

test('a sentry facing the runner in range and sight costs one life and freezes', () => {
  const w = sightWorld();
  const ev = stepWorld(w, still, TICK);
  expect(w.lives).toBe(2);
  expect(w.runner.frozenFor).toBe(FREEZE_SECONDS);
  expect(ev).toContainEqual({ type: 'spotted', by: 0 });
  const ev2 = stepWorld(w, still, TICK);
  expect(ev2.filter(e => e.type === 'spotted')).toHaveLength(0);
  expect(w.lives).toBe(2);
});

test('a wall between sentry and runner blocks sight', () => {
  const w = sightWorld({ x: 500, y: 450 }, [{ x: 440, y: 400, w: 20, h: 100 }]);
  const ev = stepWorld(w, still, TICK);
  expect(w.lives).toBe(3);
  expect(ev.filter(e => e.type === 'spotted')).toHaveLength(0);
});

test('a runner behind the sentry is not seen', () => {
  const w = sightWorld({ x: 300, y: 450 });
  const ev = stepWorld(w, still, TICK);
  expect(w.lives).toBe(3);
  expect(ev.filter(e => e.type === 'spotted')).toHaveLength(0);
});

test('a frozen runner ignores input', () => {
  const w = sightWorld({ x: 800, y: 800 });
  w.runner.frozenFor = 1;
  const before = { ...w.runner.pos };
  stepWorld(w, { x: 1, y: 0 }, TICK);
  expect(w.runner.pos).toEqual(before);
});

test('time running out ends the round once', () => {
  const w = createWorld(buildRound(2), { roundSeconds: 1 });
  const events = [...Array(61)].flatMap(() => stepWorld(w, { x: 0, y: 0 }, TICK));
  expect(w.over).toBe('time');
  expect(events.filter(e => e.type === 'over')).toHaveLength(1);
  expect(stepWorld(w, { x: 1, y: 0 }, TICK)).toEqual([]);
});

test('losing the last life ends the round with reason lives', () => {
  const w = sightWorld();
  w.lives = 1;
  const ev = stepWorld(w, still, TICK);
  expect(w.lives).toBe(0);
  expect(w.over).toBe('lives');
  expect(ev).toContainEqual({ type: 'over', reason: 'lives' });
  expect(stepWorld(w, { x: 1, y: 0 }, TICK)).toEqual([]);
});

test('sentries join at two thirds and one third of the time', () => {
  const w = createWorld(buildRound(3), { roundSeconds: 9 });
  expect(w.sentries).toHaveLength(2);
  for (let i = 0; i < 3 * 60 + 1; i++) stepWorld(w, { x: 0, y: 0 }, TICK);
  expect(w.sentries).toHaveLength(3);
  for (let i = 0; i < 3 * 60; i++) stepWorld(w, { x: 0, y: 0 }, TICK);
  expect(w.sentries).toHaveLength(4);
});

test('no sentry sees the runner at spawn on the first tick (first 30 seeds)', () => {
  for (let seed = 0; seed < 30; seed++) {
    const w = createWorld(buildRound(seed));
    const ev = stepWorld(w, still, TICK);
    expect(ev.filter(e => e.type === 'spotted'), `seed ${seed}`).toHaveLength(0);
    expect(w.lives, `seed ${seed}`).toBe(LIVES);
  }
});
