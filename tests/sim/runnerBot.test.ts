import { LIGHT_RADIUS } from '../../src/sim/constants';
import { addPing } from '../../src/sim/pings';
import { buildRound } from '../../src/sim/round';
import { createRunnerBot, runnerBotInput } from '../../src/sim/runnerBot';
import { createWorld, type World } from '../../src/sim/world';

/** Runner in open floor with every sentry and core moved far away, so only what a test adds matters. */
function bareWorld(): World {
  const w = createWorld(buildRound(3));
  w.runner.pos = { x: 800, y: 450 };
  w.setup.layout.walls = w.setup.layout.walls.slice(0, 4); // keep only the border
  for (const s of w.sentries) s.pos = { x: 100, y: 100 };
  w.cores = [{ x: 1500, y: 800 }];
  return w;
}

test('heads for the newest go ping', () => {
  const w = bareWorld();
  addPing(w, { x: 800, y: 200 });
  addPing(w, { x: 1000, y: 450 });
  const i = runnerBotInput(createRunnerBot(), w, 1 / 60);
  expect(i.x).toBeGreaterThan(0.9);
  expect(Math.abs(i.y)).toBeLessThan(0.2);
});

test('steers away from a danger ping ahead', () => {
  const w = bareWorld();
  addPing(w, { x: 1100, y: 450 });
  w.sentries[0].pos = { x: 900, y: 470 };
  addPing(w, { x: 900, y: 470 }); // danger, 100 ahead and a little below
  w.sentries[0].pos = { x: 100, y: 100 };
  const i = runnerBotInput(createRunnerBot(), w, 1 / 60);
  expect(i.y).toBeLessThan(0);
});

test('does not see a sentry outside the light', () => {
  const w = bareWorld();
  addPing(w, { x: 1100, y: 450 });
  const at = (x: number) => {
    w.sentries[0].pos = { x, y: 460 };
    return runnerBotInput(createRunnerBot(), w, 1 / 60);
  };
  expect(at(800 + 500)).toEqual(at(800 + LIGHT_RADIUS + 160));
  expect(at(800 + 100)).not.toEqual(at(800 + 500));
});
