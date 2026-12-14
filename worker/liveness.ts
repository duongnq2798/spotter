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
 * Rebuilds the room after the Durable Object woke from hibernation (its memory was reset): replays each socket's
 * saved join, host first, straight into the registry, and throws the notices away so nobody is told twice.
 */
export function restoreRoom(core: RelayCore, sockets: readonly { id: ConnId; join?: JoinMsg }[]): void {
  const joined = sockets.filter(s => s.join);
  for (const role of ['host', 'spotter'] as const) {
    for (const s of joined) if (s.join!.role === role) core.registry.join(s.id, s.join!);
  }
}
