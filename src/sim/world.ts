import {
  CORE_MIN_RESPAWN_DIST,
  CORE_RADIUS,
  CORES_LIVE,
  FREEZE_SECONDS,
  LIVES,
  ROUND_SECONDS,
  RUNNER_RADIUS,
  RUNNER_SPEED,
  SENTRY_CONE,
  SENTRY_RANGE,
  SENTRY_SPEED,
  SENTRY_SPEED_END,
} from './constants';
import { angleDiff, dist, hasLineOfSight, moveCircle, type Vec } from './geometry';
import { agePings } from './pings';
import { createRng, type Rng } from './rng';
import type { RoundSetup } from './round';

/** Stick or keys, each axis in [-1, 1]. */
export interface RunnerInput {
  x: number;
  y: number;
}

/** A patrolling sentry: `route` indexes `setup.layout.sentryRoutes`, `next` is the waypoint it walks towards. */
export interface Sentry {
  pos: Vec;
  facing: number;
  route: number;
  next: number;
}

/** 'go' = head here, 'danger' = a sentry is here. */
export type PingKind = 'go' | 'danger';

export interface Ping {
  pos: Vec;
  kind: PingKind;
  /** Seconds since the ping was placed. */
  age: number;
}

export interface World {
  setup: RoundSetup;
  roundSeconds: number;
  timeLeft: number;
  lives: number;
  score: number;
  runner: { pos: Vec; frozenFor: number };
  sentries: Sentry[];
  cores: Vec[];
  pings: Ping[];
  over: null | 'time' | 'lives';
  rng: Rng;
}

export type WorldEvent =
  | { type: 'core'; at: Vec }
  | { type: 'spotted'; by: number }
  | { type: 'over'; reason: 'time' | 'lives' };

/** Routes 0 and 1 patrol from the start; route 2 joins at 2/3 of the time left, route 3 at 1/3. */
const JOIN_AT: readonly { route: number; fraction: number }[] = [
  { route: 2, fraction: 2 / 3 },
  { route: 3, fraction: 1 / 3 },
];

/** Mixed into the seed so the world's random stream differs from the one that chose the layout. */
const WORLD_SEED_SALT = 0x9e3779b9;

function makeSentry(w: World, route: number): Sentry {
  const points = w.setup.layout.sentryRoutes[route];
  const pos = { ...points[0] };
  const next = 1 % points.length;
  const target = points[next];
  const facing = target.x === pos.x && target.y === pos.y ? 0 : Math.atan2(target.y - pos.y, target.x - pos.x);
  return { pos, facing, route, next };
}

/**
 * A random core spot that is not already live, preferring spots at least CORE_MIN_RESPAWN_DIST from the
 * runner; falls back to any free spot if none is that far.
 */
function newCore(w: World): Vec {
  const free = w.setup.layout.coreSpots.filter(s => !w.cores.some(c => c.x === s.x && c.y === s.y));
  const far = free.filter(s => dist(s, w.runner.pos) >= CORE_MIN_RESPAWN_DIST);
  const pool = far.length > 0 ? far : free;
  return { ...pool[Math.floor(w.rng() * pool.length)] };
}

export function createWorld(setup: RoundSetup, opts?: { roundSeconds?: number }): World {
  const roundSeconds = opts?.roundSeconds ?? ROUND_SECONDS;
  const w: World = {
    setup,
    roundSeconds,
    timeLeft: roundSeconds,
    lives: LIVES,
    score: 0,
    runner: { pos: { ...setup.layout.spawn }, frozenFor: 0 },
    sentries: [],
    cores: [],
    pings: [],
    over: null,
    rng: createRng((setup.seed ^ WORLD_SEED_SALT) >>> 0),
  };
  w.sentries = [0, 1].filter(r => r < setup.layout.sentryRoutes.length).map(r => makeSentry(w, r));
  for (let i = 0; i < CORES_LIVE && i < setup.layout.coreSpots.length; i++) w.cores.push(newCore(w));
  return w;
}

function moveSentry(w: World, s: Sentry, distance: number): void {
  const points = w.setup.layout.sentryRoutes[s.route];
  let left = distance;
  // Bounded so a route of identical points cannot loop forever.
  for (let guard = 0; guard <= points.length && left > 0; guard++) {
    const target = points[s.next];
    const dx = target.x - s.pos.x;
    const dy = target.y - s.pos.y;
    const d = Math.hypot(dx, dy);
    if (d > 0) s.facing = Math.atan2(dy, dx);
    if (d > left) {
      s.pos = { x: s.pos.x + (dx / d) * left, y: s.pos.y + (dy / d) * left };
      return;
    }
    s.pos = { ...target };
    left -= d;
    s.next = (s.next + 1) % points.length;
  }
}

function sees(w: World, s: Sentry): boolean {
  const r = w.runner.pos;
  if (dist(s.pos, r) > SENTRY_RANGE) return false;
  if (angleDiff(s.facing, Math.atan2(r.y - s.pos.y, r.x - s.pos.x)) > SENTRY_CONE / 2) return false;
  return hasLineOfSight(s.pos, r, w.setup.layout.walls);
}

/** Advances the world by `dt` seconds and returns what happened. Does nothing once the round is over. */
export function stepWorld(w: World, input: RunnerInput, dt: number): WorldEvent[] {
  if (w.over) return [];
  const events: WorldEvent[] = [];
  const layout = w.setup.layout;

  w.timeLeft -= dt;
  // Pings fade on the round clock, whether or not the runner is frozen.
  agePings(w, dt);

  for (const { route, fraction } of JOIN_AT) {
    if (w.timeLeft <= w.roundSeconds * fraction && route < layout.sentryRoutes.length &&
        !w.sentries.some(s => s.route === route)) {
      w.sentries.push(makeSentry(w, route));
    }
  }

  // Runner: frozen means input is ignored.
  if (w.runner.frozenFor > 0) {
    w.runner.frozenFor = Math.max(0, w.runner.frozenFor - dt);
  } else {
    let ix = Math.max(-1, Math.min(1, input.x));
    let iy = Math.max(-1, Math.min(1, input.y));
    const len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
    }
    const step = RUNNER_SPEED * dt;
    w.runner.pos = moveCircle(w.runner.pos, RUNNER_RADIUS, { x: ix * step, y: iy * step }, layout.walls);
  }

  // Sentries speed up linearly from 1x to SENTRY_SPEED_END over the round.
  const progress = Math.min(1, Math.max(0, 1 - w.timeLeft / w.roundSeconds));
  const speed = SENTRY_SPEED * (1 + (SENTRY_SPEED_END - 1) * progress);
  for (const s of w.sentries) moveSentry(w, s, speed * dt);

  // Cores.
  for (let i = 0; i < w.cores.length; i++) {
    const c = w.cores[i];
    if (dist(c, w.runner.pos) <= RUNNER_RADIUS + CORE_RADIUS) {
      w.score += 1;
      events.push({ type: 'core', at: { ...c } });
      w.cores.splice(i, 1);
      i--;
      w.cores.push(newCore(w));
    }
  }

  // Sight: a frozen runner cannot be seen again.
  if (w.runner.frozenFor <= 0) {
    const by = w.sentries.findIndex(s => sees(w, s));
    if (by >= 0) {
      w.lives -= 1;
      w.runner.frozenFor = FREEZE_SECONDS;
      events.push({ type: 'spotted', by });
      if (w.lives <= 0) {
        w.lives = 0;
        w.over = 'lives';
        events.push({ type: 'over', reason: 'lives' });
      }
    }
  }

  if (!w.over && w.timeLeft <= 0) {
    w.timeLeft = 0;
    w.over = 'time';
    events.push({ type: 'over', reason: 'time' });
  }

  return events;
}
