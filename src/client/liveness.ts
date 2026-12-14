import type { Phase } from '../net/protocol';

/** The host sends a snapshot about 20 times a second during a round, so this much silence means the link is dead. */
export const STALE_SECONDS = 3;

/** True when the Spotter should drop its connection and join again: a round is on, but nothing has arrived lately. */
export function shouldReconnect(phase: Phase | null, lastMessageAt: number, now: number): boolean {
  return (phase === 'countdown' || phase === 'playing') && now - lastMessageAt > STALE_SECONDS;
}

/**
 * How long a Runner whose own room code is refused (`room-taken`) keeps asking for that same code. After a network
 * blip the relay still holds the old connection for a while; keeping the code keeps the Spotter's link and QR
 * working. A code refused for longer than this really belongs to someone else, so the Runner makes a new one.
 */
export const KEEP_CODE_MS = 20_000;

export function keepCode(refusedSince: number, now: number): boolean {
  return now - refusedSince < KEEP_CODE_MS;
}
