import { hasLineOfSight, dist, type Vec } from '../../src/sim/geometry';
import { buildNav, cellOf, findPath } from '../../src/sim/nav';
import { addPing, classifyTap } from '../../src/sim/pings';
import { buildRound } from '../../src/sim/round';
import {
  BOT_LOOKAHEAD,
  BOT_THINK_SECONDS,
  CALLOUT_MIN_GAP,
  createSpotterBot,
  spotterBotStep,
  type BotAction,
} from '../../src/sim/spotterBot';
import { createWorld, type World } from '../../src/sim/world';

/** An open spot `d` from `from` with a clear line to it, scanning directions from `angle0`. */
function openNear(w: World, from: Vec, d: number, angle0 = 0): Vec {
  const nav = buildNav(w.setup.layout);
  for (let k = 0; k < 72; k++) {
    const a = angle0 + (k * Math.PI) / 36;
    const p = { x: from.x + Math.cos(a) * d, y: from.y + Math.sin(a) * d };
    if (nav.open[cellOf(nav, p)] && hasLineOfSight(from, p, w.setup.layout.walls)) return p;
  }
  throw new Error('no open spot');
}

/** A world with every sentry parked far from the Runner, facing away. */
function quietWorld(seed = 3): World {
  const w = createWorld(buildRound(seed));
  for (const s of w.sentries) {
    const r = w.runner.pos;
    s.pos = { x: r.x < 800 ? 1500 : 100, y: r.y < 450 ? 820 : 80 };
    s.facing = Math.atan2(s.pos.y - r.y, s.pos.x - r.x);
  }
  return w;
}

const taps = (a: BotAction[]) => a.flatMap(x => (x.type === 'tap' ? [x.at] : []));
const callouts = (a: BotAction[]) => a.flatMap(x => (x.type === 'callout' ? [x.word] : []));

test('a sentry close to the Runner gets a danger ping first', () => {
  const w = quietWorld();
  const s = w.sentries[0];
  s.pos = openNear(w, w.runner.pos, 100);
  s.facing = Math.atan2(s.pos.y - w.runner.pos.y, s.pos.x - w.runner.pos.x); // facing away
  const t = taps(spotterBotStep(createSpotterBot(w.setup.layout), w, BOT_THINK_SECONDS));
  expect(t).toHaveLength(1);
  expect(classifyTap(w, t[0])).toBe('danger');
});

test('with no threat the bot pings an open waypoint in sight, up to 200 away, on the way to a core', () => {
  const w = quietWorld();
  const nav = buildNav(w.setup.layout);
  const t = taps(spotterBotStep(createSpotterBot(w.setup.layout), w, BOT_THINK_SECONDS));
  expect(t).toHaveLength(1);
  const at = t[0];
  expect(classifyTap(w, at)).toBe('go');
  expect(nav.open[cellOf(nav, at)]).toBe(1);
  expect(dist(at, w.runner.pos)).toBeLessThanOrEqual(BOT_LOOKAHEAD);
  expect(hasLineOfSight(w.runner.pos, at, w.setup.layout.walls)).toBe(true);
  const fromRunner = findPath(nav, w.runner.pos, w.cores)!.length;
  const fromPing = findPath(nav, at, w.cores)!.length;
  expect(fromPing).toBeLessThan(fromRunner);
});

test('one decision per BOT_THINK_SECONDS', () => {
  const w = quietWorld();
  const bot = createSpotterBot(w.setup.layout);
  expect(taps(spotterBotStep(bot, w, 0.2))).toHaveLength(1);
  expect(spotterBotStep(bot, w, 0.2)).toEqual([]);
});

test('no tap when a fresh go ping already marks the waypoint', () => {
  const w = quietWorld();
  const first = taps(spotterBotStep(createSpotterBot(w.setup.layout), w, BOT_THINK_SECONDS))[0];
  addPing(w, first);
  expect(taps(spotterBotStep(createSpotterBot(w.setup.layout), w, BOT_THINK_SECONDS))).toEqual([]);
});

test('nothing while the Runner is frozen or the round is over', () => {
  const w = quietWorld();
  w.runner.frozenFor = 1;
  expect(spotterBotStep(createSpotterBot(w.setup.layout), w, BOT_THINK_SECONDS)).toEqual([]);
  w.runner.frozenFor = 0;
  w.over = 'time';
  expect(spotterBotStep(createSpotterBot(w.setup.layout), w, BOT_THINK_SECONDS)).toEqual([]);
});

test('spoken callouts are at least CALLOUT_MIN_GAP apart', () => {
  const w = quietWorld();
  const bot = createSpotterBot(w.setup.layout);
  const at: number[] = [];
  for (let i = 0; i < 100; i++) {
    // Walk the Runner around so the direction keeps changing.
    w.runner.pos = openNear(w, w.runner.pos, 40, i);
    if (callouts(spotterBotStep(bot, w, 0.1)).length) at.push(i * 0.1);
  }
  expect(at.length).toBeGreaterThan(1);
  for (let k = 1; k < at.length; k++) expect(at[k] - at[k - 1]).toBeGreaterThanOrEqual(CALLOUT_MIN_GAP - 1e-9);
});

test('same world, same steps, same actions', () => {
  const run = () => {
    const w = createWorld(buildRound(11));
    const bot = createSpotterBot(w.setup.layout);
    return [0, 1, 2, 3, 4].map(() => spotterBotStep(bot, w, BOT_THINK_SECONDS));
  };
  expect(run()).toEqual(run());
});

test('a Runner standing in a sentry cone hears "wait"', () => {
  const w = quietWorld();
  const s = w.sentries[0];
  s.pos = openNear(w, w.runner.pos, 100);
  s.facing = Math.atan2(w.runner.pos.y - s.pos.y, w.runner.pos.x - s.pos.x); // looking at the Runner
  expect(callouts(spotterBotStep(createSpotterBot(w.setup.layout), w, BOT_THINK_SECONDS))).toContain('wait');
});

test('with no way past the sentries, the bot says "wait" and still points along the wall-only path', () => {
  const w = quietWorld();
  const nav = buildNav(w.setup.layout);
  // A sentry right on the Runner blocks every cell around it; a fresh danger ping on it means no new danger tap.
  const s = w.sentries[0];
  s.pos = { ...w.runner.pos };
  addPing(w, s.pos);
  const actions = spotterBotStep(createSpotterBot(w.setup.layout), w, BOT_THINK_SECONDS);
  expect(callouts(actions)).toContain('wait');
  const t = taps(actions);
  expect(t).toHaveLength(1);
  expect(nav.open[cellOf(nav, t[0])]).toBe(1);
  expect(hasLineOfSight(w.runner.pos, t[0], w.setup.layout.walls)).toBe(true);
});
