import { createRelayCore, DEFAULT_LIMITS, type RelayIO } from '../../server/relayCore';

function harness() {
  const sent: Array<{ to: string; text: string }> = [];
  const closed: string[] = [];
  const io: RelayIO = { send: (to, text) => sent.push({ to, text }), close: id => closed.push(id) };
  const core = createRelayCore(io);
  const to = (id: string) => sent.filter(m => m.to === id).map(m => m.text);
  const clear = () => (sent.length = 0);
  return { core, sent, closed, to, clear };
}

const join = (room: string, role: string) => JSON.stringify({ type: 'join', room, role });
const BAD = JSON.stringify({ type: 'error', reason: 'bad-message' });
const ROUND = '{"type":"round","seed":7,"phase":"countdown","roundSeconds":90}';
const TAP = '{"type":"tap","x":10,"y":20}';

function paired() {
  const t = harness();
  t.core.message('h', join('ABCD', 'host'), 0);
  t.core.message('s', join('ABCD', 'spotter'), 0);
  t.clear();
  return t;
}

/** A tap padded with an extra field to exactly `bytes` UTF-8 bytes, using `fill` (one or two bytes each). */
function tapOfBytes(bytes: number, fill: string): string {
  const head = '{"type":"tap","x":1,"y":2,"pad":"';
  const tail = '"}';
  const room = bytes - head.length - tail.length;
  const per = new TextEncoder().encode(fill).length;
  return head + fill.repeat(Math.floor(room / per)) + 'a'.repeat(room % per) + tail;
}

test("'ping' is answered with 'pong' to the sender only, before any join", () => {
  const t = harness();
  t.core.message('x', 'ping', 0);
  expect(t.sent).toEqual([{ to: 'x', text: 'pong' }]);
});

test('the first message must be a join; anything else gets bad-message', () => {
  const t = harness();
  t.core.message('x', TAP, 0);
  expect(t.to('x')).toEqual([BAD]);
});

test('a host may send round and snap, a spotter only tap; others get bad-message', () => {
  const t = paired();
  t.core.message('h', ROUND, 0);
  t.core.message('s', TAP, 0);
  expect(t.to('s')).toEqual([ROUND]);
  expect(t.to('h')).toEqual([TAP]);
  t.clear();
  t.core.message('s', ROUND, 0);
  t.core.message('h', TAP, 0);
  expect(t.to('s')).toEqual([BAD]);
  expect(t.to('h')).toEqual([BAD]);
});

test('a binary frame gets bad-message and nothing is forwarded', () => {
  const t = paired();
  t.core.message('s', new TextEncoder().encode(TAP), 0);
  expect(t.sent).toEqual([{ to: 's', text: BAD }]);
});

test('a 4097-byte text frame gets bad-message; a 4096-byte one is forwarded', () => {
  const t = paired();
  const big = tapOfBytes(4097, 'é');
  expect(big.length).toBeLessThan(4096);
  t.core.message('s', big, 0);
  expect(t.sent).toEqual([{ to: 's', text: BAD }]);
  t.clear();
  const fits = tapOfBytes(4096, 'é');
  t.core.message('s', fits, 0);
  expect(t.sent).toEqual([{ to: 'h', text: fits }]);
});

test('after room-full the first spotter still receives the host snapshots', () => {
  const t = paired();
  t.core.message('s2', join('ABCD', 'spotter'), 0);
  expect(t.to('s2')).toEqual([JSON.stringify({ type: 'error', reason: 'room-full' })]);
  t.core.message('h', ROUND, 0);
  expect(t.to('s')).toEqual([ROUND]);
  expect(t.to('s2')).toHaveLength(1);
});

test('closed(id) tells the peer it left', () => {
  const t = paired();
  t.core.closed('s');
  expect(t.to('h')).toEqual([JSON.stringify({ type: 'peer', role: 'spotter', connected: false })]);
});

const SNAP = JSON.stringify({ type: 'snap', s: { t: 1, lives: 3, score: 0, r: [1, 2], f: 0, sn: [], c: [], p: [] } });

test('a spotter tapping 50 times at once has only 8 forwarded, and none gets an error', () => {
  const t = paired();
  for (let i = 0; i < 50; i++) t.core.message('s', TAP, 1000);
  expect(t.to('h')).toHaveLength(DEFAULT_LIMITS.tapsPerSecond);
  expect(t.to('s')).toEqual([]);
});

test('the tap budget refills: 8 more taps a second later are forwarded', () => {
  const t = paired();
  for (let i = 0; i < 20; i++) t.core.message('s', TAP, 1000);
  t.clear();
  for (let i = 0; i < 20; i++) t.core.message('s', TAP, 2000);
  expect(t.to('h')).toHaveLength(8);
});

test('a host sending 100 snapshots at once has all but 40 dropped; another room is unaffected', () => {
  const t = paired();
  t.core.message('h2', join('WXYZ', 'host'), 0);
  t.core.message('s2', join('WXYZ', 'spotter'), 0);
  t.clear();
  for (let i = 0; i < 100; i++) t.core.message('h', SNAP, 5000);
  for (let i = 0; i < 20; i++) t.core.message('h2', SNAP, 5000 + i * 50);
  expect(t.to('s')).toHaveLength(DEFAULT_LIMITS.snapsPerSecond);
  expect(t.to('s2')).toHaveLength(20);
});
