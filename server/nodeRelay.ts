import { WebSocketServer, type WebSocket } from 'ws';
import { MAX_MESSAGE_BYTES, parseMessage, type RelayMsg, type Role } from '../src/net/protocol';
import { RoomRegistry, type ConnId, type Outbox } from './rooms';

/** Which message types each role may send once joined; everything else is a bad message. */
const ALLOWED: Record<Role, readonly string[]> = { host: ['round', 'snap'], spotter: ['tap'] };
const BAD: RelayMsg = { type: 'error', reason: 'bad-message' };

export interface Relay {
  port: number;
  close(): Promise<void>;
}

/**
 * How often the relay pings every socket. A socket that has not answered the previous ping is terminated, so a
 * phone that locked or lost Wi-Fi without closing its connection is noticed within two intervals and its slot frees.
 */
export const HEARTBEAT_MS = 5000;

/** Starts the WebSocket relay. Port 0 picks a free port; the chosen port is returned. */
export function startRelay(opts: { port: number; heartbeatMs?: number }): Promise<Relay> {
  const registry = new RoomRegistry();
  const sockets = new Map<ConnId, WebSocket>();
  const alive = new WeakMap<WebSocket, boolean>();
  let nextId = 0;
  // Allow some slack over the message limit so an oversized message gets an error reply instead of a dropped socket.
  const wss = new WebSocketServer({ port: opts.port, maxPayload: MAX_MESSAGE_BYTES * 4 });

  const deliver = (out: Outbox) => {
    for (const { to, msg } of out) sockets.get(to)?.send(JSON.stringify(msg));
  };

  wss.on('connection', ws => {
    const id = String(nextId++);
    sockets.set(id, ws);
    alive.set(ws, true);
    ws.on('pong', () => alive.set(ws, true));
    ws.on('message', (data, isBinary) => {
      const raw = isBinary ? '' : data.toString();
      const msg = parseMessage(raw);
      const role = registry.roleOf(id);
      if (!msg) return void ws.send(JSON.stringify(BAD));
      if (msg.type === 'join') return deliver(registry.join(id, msg));
      if (!role || !ALLOWED[role].includes(msg.type)) return void ws.send(JSON.stringify(BAD));
      const peer = registry.peerOf(id);
      if (peer) sockets.get(peer)?.send(raw);
    });
    ws.on('close', () => {
      sockets.delete(id);
      deliver(registry.leave(id));
    });
    ws.on('error', () => ws.terminate());
  });

  const heartbeat = setInterval(() => {
    for (const ws of sockets.values()) {
      if (!alive.get(ws)) {
        ws.terminate();
        continue;
      }
      alive.set(ws, false);
      ws.ping();
    }
  }, opts.heartbeatMs ?? HEARTBEAT_MS);

  return new Promise((resolve, reject) => {
    wss.once('error', reject);
    wss.once('listening', () => {
      const address = wss.address();
      const port = typeof address === 'object' && address ? address.port : opts.port;
      resolve({
        port,
        close: () => new Promise<void>(res => {
          clearInterval(heartbeat);
          for (const ws of sockets.values()) ws.terminate();
          wss.close(() => res());
        }),
      });
    });
  });
}
