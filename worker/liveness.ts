// Pure helpers for the room Durable Object. No `cloudflare:workers` import here, so Vitest can load this file.
import type { JoinMsg } from '../src/net/protocol';
import type { RelayCore } from '../server/relayCore';
import type { ConnId } from '../server/rooms';

/**
 * Clients send the text `ping` every 4 s and the runtime answers `pong` for us. A socket with no ping for this
 * long (a phone that locked or lost signal without closing) is closed so its slot frees up.
 */
export const STALE_MS = 15_000;

export function isStale(now: number, connectedAt: number, lastPongAt: number | null): boolean {
  return now - (lastPongAt ?? connectedAt) > STALE_MS;
}

/**
 * A join that would be refused because the slot is held (room-full, room-taken) may replace the holder once the
 * holder has missed two keepalives. Checked only on contention, so an idle room needs no timer and can hibernate.
 */
export const EVICT_MS = 10_000;

export function mayEvict(now: number, connectedAt: number, lastPongAt: number | null): boolean {
  return now - (lastPongAt ?? connectedAt) > EVICT_MS;
}

/**
 * The periodic stale check runs only while game traffic (rounds, snapshots, taps) flowed recently: during play the
 * object is awake anyway, and a quiet lobby is left alone so it can hibernate instead of being billed all day.
 */
export const TRAFFIC_GRACE_MS = 10_000;

export function keepChecking(now: number, lastTrafficAt: number): boolean {
  return now - lastTrafficAt < TRAFFIC_GRACE_MS;
}

/**
 * Rebuilds the room after the Durable Object woke from hibernation (its memory was reset): replays each socket's
 * saved join, host first, straight into the registry, and throws the notices away so nobody is told twice.
 * Sockets that are no longer open are skipped.
 */
export function restoreRoom(core: RelayCore, sockets: readonly { id: ConnId; open: boolean; join?: JoinMsg }[]): void {
  // A socket that is already closing (a dropped phone the relay closed) must not take its old slot back.
  const joined = sockets.filter(s => s.open && s.join);
  for (const role of ['host', 'spotter'] as const) {
    for (const s of joined) if (s.join!.role === role) core.registry.join(s.id, s.join!);
  }
}
