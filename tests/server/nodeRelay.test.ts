import WebSocket from 'ws';
import { startRelay } from '../../server/nodeRelay';

type Client = { ws: WebSocket; next(): Promise<string>; send(s: string): void; close(): Promise<void> };

async function client(port: number): Promise<Client> {
  const ws = new WebSocket(`ws://127.0.0.1:${port}`);
  const queue: string[] = [];
  const waiters: Array<(s: string) => void> = [];
  ws.on('message', data => {
    const s = data.toString();
    const w = waiters.shift();
    if (w) w(s); else queue.push(s);
  });
  await new Promise<void>((res, rej) => { ws.once('open', () => res()); ws.once('error', rej); });
  return {
    ws,
    next: () => new Promise<string>((res, rej) => {
      const q = queue.shift();
      if (q !== undefined) return res(q);
      const t = setTimeout(() => rej(new Error('no message within 1 s')), 1000);
      waiters.push(s => { clearTimeout(t); res(s); });
    }),
    send: s => ws.send(s),
    close: () => new Promise<void>(res => { ws.once('close', () => res()); ws.close(); }),
  };
}

const json = (s: string) => JSON.parse(s);
const join = (room: string, role: string) => JSON.stringify({ type: 'join', room, role });
const ROUND = '{"type":"round","seed":7,"phase":"countdown","roundSeconds":90}';
const TAP = '{"type":"tap","x":10,"y":20}';

let relay: Awaited<ReturnType<typeof startRelay>>;
beforeEach(async () => { relay = await startRelay({ port: 0 }); });
afterEach(async () => { await relay.close(); });

async function pair(room = 'ABCD') {
  const h = await client(relay.port);
  h.send(join(room, 'host'));
  expect(json(await h.next())).toEqual({ type: 'joined', role: 'host' });
  const s = await client(relay.port);
  s.send(join(room, 'spotter'));
  expect(json(await s.next())).toEqual({ type: 'joined', role: 'spotter' });
  expect(json(await h.next())).toEqual({ type: 'peer', role: 'spotter', connected: true });
  expect(json(await s.next())).toEqual({ type: 'peer', role: 'host', connected: true });
  return { h, s };
}

test('host and spotter pair, and messages are forwarded verbatim both ways', async () => {
  const { h, s } = await pair();
  h.send(ROUND);
  expect(await s.next()).toBe(ROUND);
  s.send(TAP);
  expect(await h.next()).toBe(TAP);
});

test('a malformed message gets bad-message and the socket stays usable', async () => {
  const { h, s } = await pair();
  s.send('garbage');
  expect(json(await s.next())).toEqual({ type: 'error', reason: 'bad-message' });
  s.send(TAP);
  expect(await h.next()).toBe(TAP);
});

test('a peer cannot send messages meant for the other role or forge relay notices', async () => {
  const { h, s } = await pair();
  s.send(ROUND);
  expect(json(await s.next())).toEqual({ type: 'error', reason: 'bad-message' });
  h.send('{"type":"peer","role":"host","connected":false}');
  expect(json(await h.next())).toEqual({ type: 'error', reason: 'bad-message' });
  h.send(TAP);
  expect(json(await h.next())).toEqual({ type: 'error', reason: 'bad-message' });
});

test('the first message must be a join', async () => {
  const c = await client(relay.port);
  c.send(TAP);
  expect(json(await c.next())).toEqual({ type: 'error', reason: 'bad-message' });
  c.send(join('ABCD', 'host'));
  expect(json(await c.next())).toEqual({ type: 'joined', role: 'host' });
});

test('a second spotter gets room-full and the first keeps working', async () => {
  const { h } = await pair();
  const s2 = await client(relay.port);
  s2.send(join('ABCD', 'spotter'));
  expect(json(await s2.next())).toEqual({ type: 'error', reason: 'room-full' });
  h.send(ROUND);
  await expect(s2.next()).rejects.toThrow();
});

test('a spotter that reconnects to the same code joins again', async () => {
  const { h, s } = await pair();
  await s.close();
  expect(json(await h.next())).toEqual({ type: 'peer', role: 'spotter', connected: false });
  const s2 = await client(relay.port);
  s2.send(join('ABCD', 'spotter'));
  expect(json(await s2.next())).toEqual({ type: 'joined', role: 'spotter' });
  expect(json(await h.next())).toEqual({ type: 'peer', role: 'spotter', connected: true });
});

test('one bad room does not affect another room', async () => {
  const a = await pair('AAAA');
  const b = await pair('BBBB');
  a.s.send('{"type":"tap","x":"oops"}');
  expect(json(await a.s.next())).toEqual({ type: 'error', reason: 'bad-message' });
  b.h.send(ROUND);
  expect(await b.s.next()).toBe(ROUND);
  await expect(a.s.next()).rejects.toThrow();
});

test('a spotter that stops answering is dropped by the heartbeat and its slot frees up', async () => {
  const fast = await startRelay({ port: 0, heartbeatMs: 50 });
  try {
    const h = await client(fast.port);
    h.send(join('QRST', 'host'));
    await h.next();
    const s = await client(fast.port);
    s.send(join('QRST', 'spotter'));
    await s.next(); await h.next(); await s.next();
    // A phone that locks or loses Wi-Fi stops reading without closing: pause its socket so no pong goes back.
    (s.ws as unknown as { _socket: { pause(): void } })._socket.pause();
    expect(json(await h.next())).toEqual({ type: 'peer', role: 'spotter', connected: false });
    const s2 = await client(fast.port);
    s2.send(join('QRST', 'spotter'));
    expect(json(await s2.next())).toEqual({ type: 'joined', role: 'spotter' });
    // The host answers pings, so it stays.
    expect(json(await h.next())).toEqual({ type: 'peer', role: 'spotter', connected: true });
  } finally {
    await fast.close();
  }
});
