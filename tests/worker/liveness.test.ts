import { createRelayCore, type RelayIO } from '../../server/relayCore';
import { EVICT_MS, isStale, keepChecking, mayEvict, restoreRoom, STALE_MS, TRAFFIC_GRACE_MS } from '../../worker/liveness';

test('a socket that never answered and is older than 15 s is stale; a younger one is not', () => {
  expect(STALE_MS).toBe(15_000);
  expect(isStale(100_000, 100_000 - 16_000, null)).toBe(true);
  expect(isStale(100_000, 100_000 - 5_000, null)).toBe(false);
});

test('a socket whose last pong was 16 s ago is stale; 3 s ago is not', () => {
  expect(isStale(100_000, 0, 100_000 - 16_000)).toBe(true);
  expect(isStale(100_000, 0, 100_000 - 3_000)).toBe(false);
});

test('restoreRoom rebuilds host and spotter so a tap is forwarded to the host, and sends nothing while restoring', () => {
  const sent: Array<{ to: string; text: string }> = [];
  const io: RelayIO = { send: (to, text) => sent.push({ to, text }), close: () => {} };
  const core = createRelayCore(io);
  // Spotter listed first on purpose: the host must still be restored first.
  restoreRoom(core, [
    { id: 's', open: true, join: { type: 'join', room: 'ABCD', role: 'spotter' } },
    { id: 'h', open: true, join: { type: 'join', room: 'ABCD', role: 'host' } },
    { id: 'x', open: true },
  ]);
  expect(sent).toEqual([]);
  const tap = '{"type":"tap","x":1,"y":2}';
  core.message('s', tap, 0);
  expect(sent).toEqual([{ to: 'h', text: tap }]);
});

test('restoreRoom skips sockets that are already closing, so a ghost spotter cannot lock out the real one', () => {
  const sent: Array<{ to: string; text: string }> = [];
  const core = createRelayCore({ send: (to, text) => sent.push({ to, text }), close: () => {} });
  restoreRoom(core, [
    { id: 'ghost', open: false, join: { type: 'join', room: 'ABCD', role: 'spotter' } },
    { id: 'h', open: true, join: { type: 'join', room: 'ABCD', role: 'host' } },
    { id: 's', open: true, join: { type: 'join', room: 'ABCD', role: 'spotter' } },
  ]);
  const tap = '{"type":"tap","x":1,"y":2}';
  core.message('s', tap, 0);
  expect(sent).toEqual([{ to: 'h', text: tap }]);
});

test('a holder that missed two keepalives (10 s) may be replaced by a new join; a live one may not', () => {
  expect(EVICT_MS).toBe(10_000);
  expect(mayEvict(100_000, 0, 100_000 - 11_000)).toBe(true);
  expect(mayEvict(100_000, 0, 100_000 - 4_000)).toBe(false);
  expect(mayEvict(100_000, 100_000 - 11_000, null)).toBe(true);
  expect(mayEvict(100_000, 100_000 - 2_000, null)).toBe(false);
});

test('the stale check keeps running only while game traffic flowed in the last 10 s', () => {
  expect(TRAFFIC_GRACE_MS).toBe(10_000);
  expect(keepChecking(100_000, 100_000 - 500)).toBe(true);
  expect(keepChecking(100_000, 100_000 - 11_000)).toBe(false);
});
