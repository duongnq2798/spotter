import type { ArenaLayout } from './arenas';
import { SENTRY_CONE, SENTRY_RANGE } from './constants';
import { angleDiff, dist, hasLineOfSight, type Vec } from './geometry';
import { buildNav, cellCenter, findPath, NAV_CELL, type Nav } from './nav';
import type { Sentry, World } from './world';

/** Words the bot can say; the Runner page turns them into speech. Directions are screen directions (y grows down). */
export type Callout = 'left' | 'right' | 'up' | 'down' | 'wait' | 'go';

export type BotAction = { type: 'tap'; at: Vec } | { type: 'callout'; word: Callout };

export interface SpotterBot {
  nav: Nav;
  /** Seconds until the next decision. */
  thinkIn: number;
  lastCallout: Callout | null;
  /** The last direction word said, so the same direction is not repeated. */
  lastDir: Callout | null;
  /** Seconds until a callout may be said again. */
  calloutIn: number;
}

/** One decision per this many seconds of round time. */
export const BOT_THINK_SECONDS = 0.45;
/** Farthest "go" waypoint from the Runner. */
export const BOT_LOOKAHEAD = 200;
/** A sentry this close to the Runner gets a "danger" ping before anything else. */
export const BOT_THREAT_RANGE = 260;
/** Seconds between two spoken callouts. */
export const CALLOUT_MIN_GAP = 1.5;

/** Extra distance and angle (radians) added to a sentry's cone when the bot decides where it is unsafe. */
const CONE_MARGIN = 30;
const CONE_ANGLE_MARGIN = 0.25;
/** Cells this close to a sentry are unsafe whatever way it faces. */
const BODY_MARGIN = 45;
/** A ping of the same kind this young and this close already says what the bot would say. */
const DANGER_FRESH = { age: 1.8, within: 50 };
const GO_FRESH = { age: 1.5, within: 70 };
/** A waypoint this close to the Runner is not worth a ping. */
const MIN_WAYPOINT = 30;

export function createSpotterBot(layout: ArenaLayout): SpotterBot {
  return { nav: buildNav(layout), thinkIn: 0, lastCallout: null, lastDir: null, calloutIn: 0 };
}

/** True when `p` is inside sentry `s`'s cone grown by the margins, or right next to it. */
function unsafe(w: World, s: Sentry, p: Vec): boolean {
  const d = dist(p, s.pos);
  if (d <= BODY_MARGIN) return true;
  if (d > SENTRY_RANGE + CONE_MARGIN) return false;
  if (angleDiff(s.facing, Math.atan2(p.y - s.pos.y, p.x - s.pos.x)) > SENTRY_CONE / 2 + CONE_ANGLE_MARGIN) return false;
  return hasLineOfSight(s.pos, p, w.setup.layout.walls);
}

/** Cells a path must avoid: every cell near enough to a sentry to be seen. Only cells around each sentry are tested. */
function unsafeCells(bot: SpotterBot, w: World): Uint8Array {
  const { nav } = bot;
  const out = new Uint8Array(nav.open.length);
  const reach = SENTRY_RANGE + CONE_MARGIN;
  for (const s of w.sentries) {
    const x0 = Math.max(0, Math.floor((s.pos.x - reach) / NAV_CELL));
    const x1 = Math.min(nav.cols - 1, Math.floor((s.pos.x + reach) / NAV_CELL));
    const y0 = Math.max(0, Math.floor((s.pos.y - reach) / NAV_CELL));
    const y1 = Math.min(nav.rows - 1, Math.floor((s.pos.y + reach) / NAV_CELL));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * nav.cols + x;
        if (!out[i] && nav.open[i] && unsafe(w, s, cellCenter(nav, i))) out[i] = 1;
      }
    }
  }
  return out;
}

function freshPing(w: World, kind: 'go' | 'danger', at: Vec, rule: { age: number; within: number }): boolean {
  return w.pings.some(p => p.kind === kind && p.age < rule.age && dist(p.pos, at) <= rule.within);
}

function direction(from: Vec, to: Vec): Callout {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
  return dy >= 0 ? 'down' : 'up';
}

/**
 * Advances the bot by `dt` seconds of round time and returns what it does now: at most one tap and one callout,
 * once every BOT_THINK_SECONDS. The caller applies taps with `addPing`, like a person's taps. Pure: the same bot
 * state and world always give the same actions.
 */
export function spotterBotStep(bot: SpotterBot, w: World, dt: number): BotAction[] {
  bot.thinkIn -= dt;
  bot.calloutIn -= dt;
  if (w.over || w.runner.frozenFor > 0 || bot.thinkIn > 0) return [];
  bot.thinkIn = BOT_THINK_SECONDS;

  const actions: BotAction[] = [];
  const say = (word: Callout) => {
    if (bot.calloutIn > 0) return;
    actions.push({ type: 'callout', word });
    bot.lastCallout = word;
    bot.calloutIn = CALLOUT_MIN_GAP;
  };
  const r = w.runner.pos;

  // 1. A sentry close by gets a danger ping first.
  const threat = w.sentries
    .filter(s => dist(s.pos, r) <= BOT_THREAT_RANGE && !freshPing(w, 'danger', s.pos, DANGER_FRESH))
    .sort((a, b) => dist(a.pos, r) - dist(b.pos, r))[0];
  if (threat) {
    actions.push({ type: 'tap', at: { ...threat.pos } });
    if (unsafe(w, threat, r)) say('wait');
    return actions;
  }

  // 2. A path to the nearest core that keeps out of sight, or failing that, any path.
  const blocked = unsafeCells(bot, w);
  let path = findPath(bot.nav, r, w.cores, i => blocked[i] === 1);
  if (!path) {
    path = findPath(bot.nav, r, w.cores);
    say('wait');
  }
  if (!path || path.length === 0) return actions;

  // 3. The farthest point along it that the Runner can see and is not too far.
  let wp = path[0];
  for (const p of path) {
    if (dist(p, r) > BOT_LOOKAHEAD) break;
    if (hasLineOfSight(r, p, w.setup.layout.walls)) wp = p;
  }
  if (dist(wp, r) < MIN_WAYPOINT || freshPing(w, 'go', wp, GO_FRESH)) return actions;
  actions.push({ type: 'tap', at: { ...wp } });

  // 4. Say the new direction; after a "wait", say "go" to resume.
  const dir = direction(r, wp);
  if (dir !== bot.lastDir) {
    const before = actions.length;
    say(dir);
    if (actions.length > before) bot.lastDir = dir;
  } else if (bot.lastCallout === 'wait') say('go');
  return actions;
}
