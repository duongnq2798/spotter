import { parseMessage, type AnyMsg, type HostMsg, type JoinMsg, type SpotterMsg } from '../net/protocol';

export interface RelayConnection {
  send(m: HostMsg | SpotterMsg): void;
  close(): void;
}

/** Relay address: VITE_RELAY_URL if set at build time, else port 8787 on the host that served the page. */
export function relayUrl(loc: Location): string {
  const fromEnv = import.meta.env.VITE_RELAY_URL as string | undefined;
  return fromEnv || `ws://${loc.hostname}:8787`;
}

const RETRY_MS = 1000;

/**
 * Opens a WebSocket to the relay and sends `join` on every (re)connect. After a drop it retries every second.
 * Only messages that pass `parseMessage` reach `on`. Sends while disconnected are dropped.
 */
export function connectRelay(url: string, join: JoinMsg, on: (m: AnyMsg) => void): RelayConnection {
  let ws: WebSocket | null = null;
  let closed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const open = () => {
    if (closed) return;
    const sock = new WebSocket(url);
    ws = sock;
    sock.onopen = () => sock.send(JSON.stringify(join));
    sock.onmessage = e => {
      if (ws !== sock || typeof e.data !== 'string') return;
      const m = parseMessage(e.data);
      if (m) on(m);
    };
    sock.onclose = () => {
      if (ws !== sock) return;
      ws = null;
      if (!closed) timer = setTimeout(open, RETRY_MS);
    };
  };
  open();

  return {
    send(m) {
      if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
    },
    close() {
      closed = true;
      clearTimeout(timer);
      const sock = ws;
      ws = null;
      sock?.close();
    },
  };
}
