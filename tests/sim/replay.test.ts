import { TICK } from '../../src/sim/constants';
import { addPing } from '../../src/sim/pings';
import {
  advanceReplay,
  createLog,
  logStep,
  logTap,
  REPLAY_SECONDS,
  replayTicksPerFrame,
  startReplay,
  type RoundLog,
} from '../../src/sim/replay';
import { buildRound } from '../../src/sim/round';
import { createRunnerBot, runnerBotInput } from '../../src/sim/runnerBot';
import { createWorld, stepWorld, type RunnerInput, type World } from '../../src/sim/world';

/** The parts of a world a replay must reproduce. */
const state = (w: World) => ({
  score: w.score,
  lives: w.lives,
  over: w.over,
  timeLeft: w.timeLeft,
  runner: w.runner,
  pings: w.pings,
  sentries: w.sentries,
  cores: w.cores,
});

/** Plays a round live the way the Runner page does (taps between ticks, then a step), logging as it goes. */
function playLive(seed: number, roundSeconds: number, input: (w: World, tick: number) => RunnerInput): { w: World; log: RoundLog } {
  const w = createWorld(buildRound(seed), { roundSeconds });
  const log = createLog(seed, roundSeconds);
  for (let tick = 0; !w.over; tick++) {
    if (tick % 47 === 5) {
      const at = { x: 200 + ((tick * 37) % 1200), y: 100 + ((tick * 53) % 700) };
      addPing(w, at);
      logTap(log, at);
    }
    const i = input(w, tick);
    stepWorld(w, i, TICK);
    logStep(log, i);
  }
  return { w, log };
}

const scripted = (_w: World, tick: number): RunnerInput => {
  const a = Math.floor(tick / 40) * 1.3;
  return { x: Math.cos(a), y: Math.sin(a) };
};

test('replaying the log gives exactly the round that was played', () => {
  const { w, log } = playLive(7, 20, scripted);
  const r = startReplay(log);
  advanceReplay(r, log, log.inputs.length);
  expect(state(r.world)).toEqual(state(w));
});

test('a round that ended on lives replays to the same end', () => {
  let found = false;
  for (let seed = 1; seed <= 30 && !found; seed++) {
    const bot = createRunnerBot();
    const { w, log } = playLive(seed, 90, live => runnerBotInput(bot, live, TICK));
    if (w.over !== 'lives') continue;
    found = true;
    const r = startReplay(log);
    advanceReplay(r, log, log.inputs.length);
    expect(state(r.world)).toEqual(state(w));
  }
  expect(found).toBe(true);
});

test('the trail has the start and then one point every 6 ticks', () => {
  const { log } = playLive(7, 5, scripted);
  const r = startReplay(log);
  advanceReplay(r, log, log.inputs.length);
  expect(r.trail).toHaveLength(Math.floor(log.inputs.length / 6) + 1);
});

test('advancing past the end stops at the final state', () => {
  const { w, log } = playLive(7, 5, scripted);
  const r = startReplay(log);
  advanceReplay(r, log, log.inputs.length + 500);
  expect(r.tick).toBe(log.inputs.length);
  expect(state(r.world)).toEqual(state(w));
});

test('a 90 s round replays at 9 ticks per 60 Hz frame, fitting REPLAY_SECONDS', () => {
  expect(REPLAY_SECONDS).toBe(10);
  const log = createLog(1, 90);
  for (let i = 0; i < 90 * 60; i++) logStep(log, { x: 0, y: 0 });
  expect(replayTicksPerFrame(log, 1 / 60)).toBe(9);
});
