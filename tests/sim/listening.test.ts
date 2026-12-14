import { TICK } from '../../src/sim/constants';
import { addPing } from '../../src/sim/pings';
import { buildRound } from '../../src/sim/round';
import { createRunnerBot, runnerBotInput } from '../../src/sim/runnerBot';
import { createSpotterBot, spotterBotStep } from '../../src/sim/spotterBot';
import { createWorld, stepWorld } from '../../src/sim/world';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

/** One full headless round: the bot Runner, with or without the bot Spotter. Returns the score. */
function play(seed: number, withSpotter: boolean): number {
  const w = createWorld(buildRound(seed));
  const runner = createRunnerBot();
  const spotter = createSpotterBot(w.setup.layout);
  while (!w.over) {
    if (withSpotter) for (const a of spotterBotStep(spotter, w, TICK)) if (a.type === 'tap') addPing(w, a.at);
    stepWorld(w, runnerBotInput(runner, w, TICK), TICK);
  }
  return w.score;
}

// Anti-goal 2: the Runner must not do well without listening to the Spotter. Bots, not people.
test('the bot Runner scores far more with the bot Spotter than without', () => {
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const withS = SEEDS.map(s => play(s, true));
  const without = SEEDS.map(s => play(s, false));
  console.log(`listening: with Spotter ${JSON.stringify(withS)} mean ${mean(withS).toFixed(2)}; without ${JSON.stringify(without)} mean ${mean(without).toFixed(2)}`);
  expect(mean(withS)).toBeGreaterThanOrEqual(2 * mean(without));
  expect(mean(withS) - mean(without)).toBeGreaterThanOrEqual(4);
}, 20_000);
