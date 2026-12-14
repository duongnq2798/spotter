import { ARENA_H, ARENA_W, LIGHT_RADIUS } from './constants';
import { dist, type Vec } from './geometry';
import type { RunnerInput, World } from './world';

/**
 * A stand-in for a person at the big screen, used by the attract demo and the headless tests. It uses only what
 * the Runner's screen shows: its own position, the pings, and cores and sentries inside the light circle.
 */
export interface RunnerBot {
  /** Heading (unit vector) used when there is nothing to follow. */
  wander: Vec | null;
  /** Seconds spent without moving MIN_PROGRESS from `stuckFrom`. */
  wanderFor: number;
  stuckFrom: Vec | null;
}

/** Danger pings closer than this push the bot away. */
const DANGER_REACH = 160;
/** Wandering, the bot turns after this long without moving MIN_PROGRESS. */
const STUCK_SECONDS = 0.5;
const MIN_PROGRESS = 10;

export function createRunnerBot(): RunnerBot {
  return { wander: null, wanderFor: 0, stuckFrom: null };
}

function unit(v: Vec): Vec {
  const l = Math.hypot(v.x, v.y);
  return l > 1e-9 ? { x: v.x / l, y: v.y / l } : { x: 0, y: 0 };
}

/** What the bot presses this tick: a direction of length 1, or 0 when it has no reason to move. */
export function runnerBotInput(bot: RunnerBot, w: World, dt: number): RunnerInput {
  const r = w.runner.pos;
  const seen = (p: Vec) => dist(p, r) <= LIGHT_RADIUS;

  // Where to go: a core in the light, else the newest "go" ping, else keep wandering.
  const core = w.cores.filter(seen).sort((a, b) => dist(a, r) - dist(b, r))[0];
  // Pings are kept oldest first, so the last one is the newest.
  const go = w.pings.filter(p => p.kind === 'go').at(-1);
  let want: Vec;
  if (core) want = unit({ x: core.x - r.x, y: core.y - r.y });
  else if (go) want = unit({ x: go.pos.x - r.x, y: go.pos.y - r.y });
  else want = wanderHeading(bot, r, dt);
  if (core || go) {
    bot.stuckFrom = null;
    bot.wanderFor = 0;
  }

  // What to avoid: danger pings near by, and sentries the bot can see.
  const threats = [
    ...w.pings.filter(p => p.kind === 'danger' && dist(p.pos, r) < DANGER_REACH).map(p => p.pos),
    ...w.sentries.filter(s => seen(s.pos)).map(s => s.pos),
  ];
  for (const t of threats) {
    const d = dist(t, r);
    const away = unit({ x: r.x - t.x, y: r.y - t.y });
    const push = 1.5 * Math.max(0, 1 - d / DANGER_REACH);
    want = { x: want.x + away.x * push, y: want.y + away.y * push };
  }
  return unit(want);
}

function wanderHeading(bot: RunnerBot, r: Vec, dt: number): Vec {
  bot.wander ??= unit({ x: ARENA_W / 2 - r.x, y: ARENA_H / 2 - r.y });
  if (bot.wander.x === 0 && bot.wander.y === 0) bot.wander = { x: 1, y: 0 };
  if (!bot.stuckFrom || dist(bot.stuckFrom, r) >= MIN_PROGRESS) {
    bot.stuckFrom = { ...r };
    bot.wanderFor = 0;
  } else {
    bot.wanderFor += dt;
    if (bot.wanderFor >= STUCK_SECONDS) {
      bot.wander = { x: -bot.wander.y, y: bot.wander.x }; // 90° clockwise on screen (y grows down)
      bot.stuckFrom = { ...r };
      bot.wanderFor = 0;
    }
  }
  return bot.wander;
}
