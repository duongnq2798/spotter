import { ARENA_H, ARENA_W, PING_DANGER_RADIUS, PING_LIFETIME, PING_MAX } from './constants';
import { dist, type Vec } from './geometry';
import type { Ping, PingKind, World } from './world';

/** A tap on (or within PING_DANGER_RADIUS of) a sentry means "danger"; anywhere else means "go". */
export function classifyTap(w: World, at: Vec): PingKind {
  return w.sentries.some(s => dist(s.pos, at) <= PING_DANGER_RADIUS) ? 'danger' : 'go';
}

/** Adds a ping at `at`, clamped into the arena; when PING_MAX are already live the oldest is dropped. */
export function addPing(w: World, at: Vec): Ping {
  const pos = {
    x: Math.min(ARENA_W, Math.max(0, at.x)),
    y: Math.min(ARENA_H, Math.max(0, at.y)),
  };
  const ping: Ping = { pos, kind: classifyTap(w, pos), age: 0 };
  w.pings.push(ping);
  while (w.pings.length > PING_MAX) w.pings.shift();
  return ping;
}

/** Ages every ping by `dt` and removes those that have lived PING_LIFETIME seconds. */
export function agePings(w: World, dt: number): void {
  for (const p of w.pings) p.age += dt;
  w.pings = w.pings.filter(p => p.age < PING_LIFETIME);
}
