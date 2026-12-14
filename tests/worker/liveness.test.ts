import { createRelayCore, type RelayIO } from '../../server/relayCore';
import { isStale, restoreRoom, STALE_MS } from '../../worker/liveness';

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
    { id: 's', join: { type: 'join', room: 'ABCD', role: 'spotter' } },
    { id: 'h', join: { type: 'join', room: 'ABCD', role: 'host' } },
    { id: 'x' },
  ]);
  expect(sent).toEqual([]);
  const tap = '{"type":"tap","x":1,"y":2}';
  core.message('s', tap, 0);
  expect(sent).toEqual([{ to: 'h', text: tap }]);
});
