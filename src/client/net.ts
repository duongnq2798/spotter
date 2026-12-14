import { parseMessage, type AnyMsg, type HostMsg, type JoinMsg, type SpotterMsg } from '../net/protocol';

export interface RelayConnection {
  send(m: HostMsg | SpotterMsg): void;
  close(): void;
}

/** 'unreachable' after UNREACHABLE_AFTER failed attempts in a row; 'open' again once the relay answers. */
export type RelayStatus = 'connecting' | 'open' | 'unreachable';

/** The part of `location` that decides the relay address. */
export interface PageLocation {
  protocol: string;
  host: string;
  hostname: string;
}

/**
 * Relay address from the build setting `fromEnv` (VITE_RELAY_URL):
 * - a path such as `/ws`: the page's own host, `wss:` for an https page and `ws:` otherwise (hosted build);
 * - a full `ws://` or `wss://` URL: used as is;
 * - nothing: port 8787 on the host that served the page (LAN play with `npm run dev`).
 */
export function relayUrl(loc: PageLocation, fromEnv?: string): string {
  if (fromEnv?.startsWith('/')) return `${loc.protocol === 'https:' ? 'wss:' : 'ws:'}//${loc.host}${fromEnv}`;
  if (fromEnv?.startsWith('ws://') || fromEnv?.startsWith('wss://')) return fromEnv;
  return `ws://${loc.hostname}:8787`;
}

/** Shown on both pages while the relay cannot be reached. */
export const UNREACHABLE_TEXT = "Can't reach the game server — retrying…";

const RETRY_MS = 1000;
/** Longest wait between retries. Every retry is a request to the relay, so a page left open must not hammer it. */
export const MAX_RETRY_MS = 15_000;
export const UNREACHABLE_AFTER = 3;
export const KEEPALIVE_MS = 4000;
/** An attempt the relay has not answered by then (a socket stuck connecting) is given up and counts as failed. */
const ANSWER_TIMEOUT_MS = 5000;

/**
 * Wait before retry number `attempt` (1, 2, 3 …): `baseMs`, then doubling, capped at MAX_RETRY_MS, and spread by up
 * to 25% either way so pages that lost the relay together do not all come back in the same instant.
 */
export function retryDelay(attempt: number, baseMs = RETRY_MS, rand: () => number = Math.random): number {
  const plain = Math.min(MAX_RETRY_MS, baseMs * 2 ** Math.max(0, attempt - 1));
  return Math.round(plain * (0.75 + 0.5 * rand()));
}

/**
 * Opens a WebSocket to `<url>?room=<code>` and sends `join` on every (re)connect. After a drop it retries after
 * a second, then waits longer after each attempt the relay did not answer (`retryDelay`). Only messages that pass `parseMessage` reach `on`; the keepalive reply `pong` never does. While open it
 * sends the text `ping` every KEEPALIVE_MS so a dead link is noticed by the relay. An attempt counts as a success
 * once the relay answers with any message (it always answers `join`); a socket that closes or stays silent before
 * that counts as a failure. Sends while disconnected are dropped.
 */
export function connectRelay(
  url: string,
  join: JoinMsg,
  on: (m: AnyMsg) => void,
  onStatus?: (s: RelayStatus) => void,
): RelayConnection {
  const target = `${url}${url.includes('?') ? '&' : '?'}room=${encodeURIComponent(join.room)}`;
  let ws: WebSocket | null = null;
  let closed = false;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let keepalive: ReturnType<typeof setInterval> | undefined;
  let failures = 0;
  let status: RelayStatus | null = null;

  const report = (s: RelayStatus) => {
    if (closed || s === status) return;
    status = s;
    onStatus?.(s);
  };

  const open = () => {
    if (closed) return;
    if (status !== 'unreachable') report('connecting');
    const sock = new WebSocket(target);
    ws = sock;
    let answered = false;
    const giveUp = setTimeout(() => sock.close(), ANSWER_TIMEOUT_MS);
    sock.onopen = () => {
      if (ws !== sock) return;
      sock.send(JSON.stringify(join));
      keepalive = setInterval(() => {
        if (sock.readyState === WebSocket.OPEN) sock.send('ping');
      }, KEEPALIVE_MS);
    };
    sock.onmessage = e => {
      if (ws !== sock || typeof e.data !== 'string') return;
      if (!answered) {
        answered = true;
        clearTimeout(giveUp);
        failures = 0;
        report('open');
      }
      if (e.data === 'pong') return;
      const m = parseMessage(e.data);
      if (m) on(m);
    };
    sock.onclose = () => {
      clearTimeout(giveUp);
      if (ws !== sock) return;
      clearInterval(keepalive);
      ws = null;
      if (closed) return;
      if (!answered && ++failures >= UNREACHABLE_AFTER) report('unreachable');
      else if (status !== 'unreachable') report('connecting');
      retry = setTimeout(open, retryDelay(failures));
    };
  };
  open();

  return {
    send(m) {
      if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
    },
    close() {
      closed = true;
      clearTimeout(retry);
      clearInterval(keepalive);
      const sock = ws;
      ws = null;
      sock?.close();
    },
  };
}
