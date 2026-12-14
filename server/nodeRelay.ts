import { WebSocketServer, type WebSocket } from 'ws';
import { MAX_MESSAGE_BYTES } from '../src/net/protocol';
import { createRelayCore } from './relayCore';
import type { ConnId } from './rooms';

export interface Relay {
  port: number;
  close(): Promise<void>;
}

/**
 * How often the relay pings every socket. A socket that has not answered the previous ping is terminated, so a
 * phone that locked or lost Wi-Fi without closing its connection is noticed within two intervals and its slot frees.
 */
export const HEARTBEAT_MS = 5000;

/** Starts the Node WebSocket relay around the shared relay core. Port 0 picks a free port; the chosen port is returned. */
export function startRelay(opts: { port: number; heartbeatMs?: number }): Promise<Relay> {
  const sockets = new Map<ConnId, WebSocket>();
  const core = createRelayCore({
    send: (to, text) => sockets.get(to)?.send(text),
    close: id => sockets.get(id)?.terminate(),
  });
  const alive = new WeakMap<WebSocket, boolean>();
  let nextId = 0;
  // Allow some slack over the message limit so an oversized message gets an error reply instead of a dropped socket.
  const wss = new WebSocketServer({ port: opts.port, maxPayload: MAX_MESSAGE_BYTES * 4 });

  wss.on('connection', ws => {
    const id = String(nextId++);
    sockets.set(id, ws);
    alive.set(ws, true);
    ws.on('pong', () => alive.set(ws, true));
    ws.on('message', (data, isBinary) => {
      const frame = Buffer.isBuffer(data) ? data : Array.isArray(data) ? Buffer.concat(data) : Buffer.from(data);
      core.message(id, isBinary ? new Uint8Array(frame) : frame.toString('utf8'), Date.now());
    });
    ws.on('close', () => {
      sockets.delete(id);
      core.closed(id);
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
