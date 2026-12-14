import { STALE_SECONDS, shouldReconnect } from '../../src/client/liveness';

test('a round that has gone quiet for longer than STALE_SECONDS needs a reconnect', () => {
  expect(STALE_SECONDS).toBe(3);
  expect(shouldReconnect('playing', 10, 13.5)).toBe(true);
  expect(shouldReconnect('countdown', 10, 13.5)).toBe(true);
});

test('a round with recent messages does not', () => {
  expect(shouldReconnect('playing', 10, 11)).toBe(false);
});

test('between rounds silence is normal, so no reconnect', () => {
  for (const phase of ['lobby', 'results', null] as const) expect(shouldReconnect(phase, 0, 100)).toBe(false);
});
