import { ATTRACT_AFTER_SECONDS, attractEvent, initialAttract } from '../../src/client/attract';

const tick = (dt: number, lobby = true, spotter = false) => ({ type: 'tick', dt, lobby, spotter }) as const;

test('an idle lobby with no Spotter starts the demo after ATTRACT_AFTER_SECONDS', () => {
  expect(ATTRACT_AFTER_SECONDS).toBe(20);
  let s = initialAttract(5);
  s = attractEvent(s, tick(19.9));
  expect(s.demo).toBe(false);
  s = attractEvent(s, tick(0.2));
  expect(s.demo).toBe(true);
  expect(s.demoSeed).toBe(5);
});

test('a shorter threshold can be passed in (for tests and the ?attractAfter= setting)', () => {
  expect(attractEvent(initialAttract(1), tick(2), 2).demo).toBe(true);
});

test('a connected Spotter, or leaving the lobby, stops and resets it', () => {
  let s = attractEvent(initialAttract(1), tick(30));
  expect(s.demo).toBe(true);
  s = attractEvent(s, tick(0.1, true, true));
  expect(s).toEqual({ idle: 0, demo: false, demoSeed: 1 });
  s = attractEvent(s, tick(30, true, true));
  expect(s.demo).toBe(false);
  s = attractEvent(attractEvent(initialAttract(1), tick(30)), tick(0.1, false));
  expect(s.demo).toBe(false);
});

test('any input stops the demo and restarts the wait', () => {
  let s = attractEvent(initialAttract(1), tick(30));
  s = attractEvent(s, { type: 'input' });
  expect(s).toEqual({ idle: 0, demo: false, demoSeed: 1 });
  s = attractEvent(s, tick(10));
  expect(s.demo).toBe(false);
});

test('when a demo round ends the next one uses the next seed', () => {
  let s = attractEvent(initialAttract(1), tick(30));
  s = attractEvent(s, { type: 'demo-over' });
  expect(s).toEqual({ idle: s.idle, demo: true, demoSeed: 2 });
});
