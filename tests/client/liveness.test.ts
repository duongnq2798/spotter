import { STALE_SECONDS, shouldReconnect, keepCode, KEEP_CODE_MS } from '../../src/client/liveness';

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

test('a Runner refused its own code keeps trying that code for 20 s, then takes a new one', () => {
  expect(KEEP_CODE_MS).toBe(20_000);
  expect(keepCode(100_000, 100_000)).toBe(true);
  expect(keepCode(100_000, 119_000)).toBe(true);
  expect(keepCode(100_000, 121_000)).toBe(false);
});
