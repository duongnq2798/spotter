import { connectRelay, MAX_RETRY_MS, relayUrl, retryDelay, type RelayStatus } from '../../src/client/net';

const page = (protocol: string, host: string) => ({ protocol, host, hostname: host.split(':')[0] });

test('an https page with /ws uses wss on the same host', () => {
  expect(relayUrl({ protocol: 'https:', host: 'spotter.example.workers.dev', hostname: 'spotter.example.workers.dev' }, '/ws')).toBe(
    'wss://spotter.example.workers.dev/ws',
  );
});

test('an http page with /ws uses ws on the same host and port', () => {
  expect(relayUrl(page('http:', '127.0.0.1:8788'), '/ws')).toBe('ws://127.0.0.1:8788/ws');
});

test('no setting keeps the LAN relay on port 8787', () => {
  expect(relayUrl(page('http:', '192.168.1.20:5173'))).toBe('ws://192.168.1.20:8787');
  expect(relayUrl(page('http:', '192.168.1.20:5173'), '')).toBe('ws://192.168.1.20:8787');
});

test('an absolute ws URL is used as is', () => {
  expect(relayUrl(page('https:', 'a.example'), 'wss://relay.example/ws')).toBe('wss://relay.example/ws');
  expect(relayUrl(page('http:', 'a.example'), 'ws://10.0.0.5:9000')).toBe('ws://10.0.0.5:9000');
});

/** A stand-in for the browser WebSocket that the test opens, answers and closes by hand. */
class FakeSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static all: FakeSocket[] = [];
  readyState = FakeSocket.CONNECTING;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  constructor(public url: string) {
    FakeSocket.all.push(this);
  }
  send(data: string) {
    this.sent.push(data);
  }
  close() {
    this.drop();
  }
  open() {
    this.readyState = FakeSocket.OPEN;
    this.onopen?.();
  }
  receive(data: string) {
    this.onmessage?.({ data });
  }
  drop() {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.onclose?.();
  }
}

const join = { type: 'join', room: 'ABCD', role: 'spotter' } as const;
const last = () => FakeSocket.all[FakeSocket.all.length - 1];

beforeEach(() => {
  FakeSocket.all = [];
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', FakeSocket);
  // No jitter in these tests: every wait is exactly the base delay.
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('connectRelay opens the relay URL with the room code and sends join on open', () => {
  connectRelay('ws://h:8787', join, () => {});
  expect(last().url).toBe('ws://h:8787?room=ABCD');
  last().open();
  expect(last().sent).toEqual([JSON.stringify(join)]);
});

test('three failed attempts in a row report unreachable; the next answer reports open', () => {
  const statuses: RelayStatus[] = [];
  connectRelay('ws://h:8787', join, () => {}, s => statuses.push(s));
  for (let i = 1; i <= 3; i++) {
    last().drop();
    vi.advanceTimersByTime(retryDelay(i));
  }
  expect(statuses).toEqual(['connecting', 'unreachable']);
  last().open();
  last().receive(JSON.stringify({ type: 'joined', role: 'spotter' }));
  expect(statuses).toEqual(['connecting', 'unreachable', 'open']);
});

test('connectRelay sends ping every 4 s while open, ignores pong and stops pinging after close()', () => {
  const got: unknown[] = [];
  const conn = connectRelay('ws://h:8787', join, m => got.push(m));
  const sock = last();
  sock.open();
  sock.receive(JSON.stringify({ type: 'joined', role: 'spotter' }));
  vi.advanceTimersByTime(8000);
  expect(sock.sent.filter(s => s === 'ping')).toHaveLength(2);
  got.length = 0;
  sock.receive('pong');
  expect(got).toEqual([]);
  conn.close();
  vi.advanceTimersByTime(8000);
  expect(sock.sent.filter(s => s === 'ping')).toHaveLength(2);
});

test('the ping timer stops when the socket closes', () => {
  connectRelay('ws://h:8787', join, () => {});
  const sock = last();
  sock.open();
  vi.advanceTimersByTime(4000);
  sock.drop();
  vi.advanceTimersByTime(800);
  vi.advanceTimersByTime(8000);
  expect(sock.sent.filter(s => s === 'ping')).toHaveLength(1);
});

test('a socket the relay never answers is given up after 5 s and counts as a failed attempt', () => {
  const statuses: RelayStatus[] = [];
  connectRelay('ws://h:8787', join, () => {}, s => statuses.push(s));
  for (let i = 1; i <= 3; i++) {
    vi.advanceTimersByTime(5000);
    vi.advanceTimersByTime(retryDelay(i));
  }
  expect(FakeSocket.all).toHaveLength(4);
  expect(statuses).toEqual(['connecting', 'unreachable']);
});

test('existing callers without onStatus keep working', () => {
  const got: unknown[] = [];
  connectRelay('ws://h:8787', join, m => got.push(m));
  last().drop();
  vi.advanceTimersByTime(1000);
  last().open();
  last().receive(JSON.stringify({ type: 'joined', role: 'spotter' }));
  expect(got).toEqual([{ type: 'joined', role: 'spotter' }]);
});

test('retryDelay doubles from the base up to a cap of 15 s, with up to 25% jitter either way', () => {
  expect(MAX_RETRY_MS).toBe(15_000);
  expect([1, 2, 3, 4, 5, 6].map(n => retryDelay(n, 1000, () => 0.5))).toEqual([1000, 2000, 4000, 8000, 15000, 15000]);
  expect(retryDelay(2, 2000, () => 0.5)).toBe(4000);
  expect(retryDelay(1, 1000, () => 0)).toBe(750);
  expect(retryDelay(1, 1000, () => 1)).toBe(1250);
});

test('after failed attempts connectRelay waits longer before each retry', () => {
  connectRelay('ws://h:8787', join, () => {});
  last().drop();
  vi.advanceTimersByTime(999);
  expect(FakeSocket.all).toHaveLength(1);
  vi.advanceTimersByTime(1);
  expect(FakeSocket.all).toHaveLength(2);
  last().drop();
  vi.advanceTimersByTime(1999);
  expect(FakeSocket.all).toHaveLength(2);
  vi.advanceTimersByTime(1);
  expect(FakeSocket.all).toHaveLength(3);
});

test('a link that was answered and then dropped is retried after 1 s again', () => {
  connectRelay('ws://h:8787', join, () => {});
  last().drop();
  vi.advanceTimersByTime(retryDelay(1));
  last().drop();
  vi.advanceTimersByTime(retryDelay(2));
  last().open();
  last().receive(JSON.stringify({ type: 'joined', role: 'spotter' }));
  last().drop();
  vi.advanceTimersByTime(1000);
  expect(FakeSocket.all).toHaveLength(4);
});
