import { TICK } from './constants';
import type { Vec } from './geometry';
import { addPing } from './pings';
import { buildRound } from './round';
import { createWorld, stepWorld, type RunnerInput, type World } from './world';

/**
 * Everything needed to play a round again: the simulation is deterministic, so the seed, the round length, the
 * input of every tick and every tap (with the tick it landed before) rebuild the whole round.
 */
export interface RoundLog {
  seed: number;
  roundSeconds: number;
  inputs: RunnerInput[];
  taps: { tick: number; at: Vec }[];
}

/** A round being played again; `trail` holds the Runner's position at the start and every TRAIL_EVERY ticks. */
export interface Replay {
  world: World;
  tick: number;
  trail: Vec[];
  /** Index of the next tap in the log to apply. */
  nextTap: number;
}

/** How long the end-of-round replay takes, whatever the length of the round. */
export const REPLAY_SECONDS = 10;
const TRAIL_EVERY = 6;

export function createLog(seed: number, roundSeconds: number): RoundLog {
  return { seed, roundSeconds, inputs: [], taps: [] };
}

/** A tap applied now lands before the next step, as on the Runner page. */
export function logTap(log: RoundLog, at: Vec): void {
  log.taps.push({ tick: log.inputs.length, at: { ...at } });
}

export function logStep(log: RoundLog, input: RunnerInput): void {
  log.inputs.push({ x: input.x, y: input.y });
}

export function startReplay(log: RoundLog): Replay {
  const world = createWorld(buildRound(log.seed), { roundSeconds: log.roundSeconds });
  return { world, tick: 0, trail: [{ ...world.runner.pos }], nextTap: 0 };
}

/** Plays up to `ticks` more ticks of the log; stops at its end. */
export function advanceReplay(r: Replay, log: RoundLog, ticks: number): void {
  const end = Math.min(log.inputs.length, r.tick + ticks);
  while (r.tick < end) {
    while (r.nextTap < log.taps.length && log.taps[r.nextTap].tick === r.tick) addPing(r.world, log.taps[r.nextTap++].at);
    stepWorld(r.world, log.inputs[r.tick], TICK);
    r.tick++;
    if (r.tick % TRAIL_EVERY === 0) r.trail.push({ ...r.world.runner.pos });
  }
}

/** Ticks to play per frame so the whole log fits in REPLAY_SECONDS. */
export function replayTicksPerFrame(log: RoundLog, frameDt: number): number {
  return Math.max(1, Math.ceil(log.inputs.length / (REPLAY_SECONDS / frameDt)));
}
