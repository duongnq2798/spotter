import { parseMessage, type RelayMsg, type Role } from '../src/net/protocol';
import { RoomRegistry, type ConnId, type Outbox } from './rooms';

/** What a host (Node `ws`, a Durable Object, a test) lets the relay do with its sockets. */
export interface RelayIO {
  send(to: ConnId, text: string): void;
  close(id: ConnId): void;
}

export interface RelayLimits {
  tapsPerSecond: number;
  snapsPerSecond: number;
}

export interface RelayCore {
  /** One frame from a socket: text, or binary (always refused). `now` is in milliseconds. */
  message(from: ConnId, data: string | ArrayBuffer | Uint8Array, now: number): void;
  /** The socket is gone, for whatever reason. */
  closed(id: ConnId): void;
  readonly registry: RoomRegistry;
}

/**
 * Forwarding budget per connection, refilled continuously. A person taps a few times a second and the host sends
 * about 20 snapshots a second, so these leave plenty of room; anything over is dropped without an error reply.
 */
export const DEFAULT_LIMITS: RelayLimits = { tapsPerSecond: 8, snapsPerSecond: 40 };

/** Which message types each role may send once joined; everything else is a bad message. */
const ALLOWED: Record<Role, readonly string[]> = { host: ['round', 'snap'], spotter: ['tap'] };
const BAD = JSON.stringify({ type: 'error', reason: 'bad-message' } satisfies RelayMsg);

/**
 * The relay's rules, with no sockets in sight: the first message must be a join, each role may send only its own
 * message types, and everything allowed is forwarded verbatim to the other side of the room. The text frame `ping`
 * is answered with `pong` (a keepalive outside the JSON protocol). Every host of the relay runs this same code.
 */
export function createRelayCore(io: RelayIO, limits: Partial<RelayLimits> = {}): RelayCore {
  const { tapsPerSecond, snapsPerSecond } = { ...DEFAULT_LIMITS, ...limits };
  const registry = new RoomRegistry();
  const buckets = new Map<ConnId, { tokens: number; at: number }>();
  /** Takes one token from the sender's bucket; false when it is empty. */
  const spend = (id: ConnId, rate: number, now: number): boolean => {
    const b = buckets.get(id) ?? { tokens: rate, at: now };
    b.tokens = Math.min(rate, b.tokens + ((now - b.at) / 1000) * rate);
    b.at = now;
    buckets.set(id, b);
    if (b.tokens < 1) return false;
    b.tokens -= 1;
    return true;
  };
  const deliver = (out: Outbox) => {
    for (const { to, msg } of out) io.send(to, JSON.stringify(msg));
  };

  return {
    registry,
    message(from, data, now) {
      if (typeof data !== 'string') return io.send(from, BAD);
      if (data === 'ping') return io.send(from, 'pong');
      const msg = parseMessage(data);
      if (!msg) return io.send(from, BAD);
      if (msg.type === 'join') return deliver(registry.join(from, msg));
      const role = registry.roleOf(from);
      if (!role || !ALLOWED[role].includes(msg.type)) return io.send(from, BAD);
      if (!spend(from, role === 'spotter' ? tapsPerSecond : snapsPerSecond, now)) return;
      const peer = registry.peerOf(from);
      if (peer) io.send(peer, data);
    },
    closed(id) {
      buckets.delete(id);
      deliver(registry.leave(id));
    },
  };
}
