import type { Phase } from '../net/protocol';

/** The host sends a snapshot about 20 times a second during a round, so this much silence means the link is dead. */
export const STALE_SECONDS = 3;

/** True when the Spotter should drop its connection and join again: a round is on, but nothing has arrived lately. */
export function shouldReconnect(phase: Phase | null, lastMessageAt: number, now: number): boolean {
  return (phase === 'countdown' || phase === 'playing') && now - lastMessageAt > STALE_SECONDS;
}
