import { flowEvent, initialFlow, type FlowState } from '../../src/client/flow';

function playing(): FlowState {
  let s = initialFlow();
  s = flowEvent(s, { type: 'spotter', connected: true });
  s = flowEvent(s, { type: 'start' });
  s = flowEvent(s, { type: 'tick', dt: 3 });
  return s;
}

test('start needs a spotter, then countdown, playing, results, lobby', () => {
  let s = initialFlow();
  s = flowEvent(s, { type: 'start' });
  expect(s.phase).toBe('lobby');
  s = flowEvent(s, { type: 'spotter', connected: true });
  s = flowEvent(s, { type: 'start' });
  expect(s.phase).toBe('countdown');
  s = flowEvent(s, { type: 'tick', dt: 3 });
  expect(s.phase).toBe('playing');
  s = flowEvent(s, { type: 'world-over' });
  expect(s.phase).toBe('results');
  s = flowEvent(s, { type: 'tick', dt: 8 });
  expect(s.phase).toBe('lobby');
});

test('losing the spotter mid-round keeps the round and flags it', () => {
  let s = playing();
  expect(s.phase).toBe('playing');
  s = flowEvent(s, { type: 'spotter', connected: false });
  expect(s.phase).toBe('playing');
  expect(s.spotterLost).toBe(true);
  s = flowEvent(s, { type: 'spotter', connected: true });
  expect(s.phase).toBe('playing');
  expect(s.spotterLost).toBe(false);
});

test('in the lobby, losing the spotter only clears spotterConnected', () => {
  let s = flowEvent(initialFlow(), { type: 'spotter', connected: true });
  s = flowEvent(s, { type: 'spotter', connected: false });
  expect(s).toEqual({ ...initialFlow(), spotterConnected: false, spotterLost: false });
  expect(flowEvent(s, { type: 'start' }).phase).toBe('lobby');
});

test('start-solo works with no Spotter and marks the round solo', () => {
  let s = initialFlow();
  expect(s.mode).toBe('duo');
  s = flowEvent(s, { type: 'start-solo' });
  expect(s.phase).toBe('countdown');
  expect(s.mode).toBe('solo');
});

test('start-solo mid-round is ignored, and the lobby is duo again', () => {
  let s = flowEvent(initialFlow(), { type: 'start-solo' });
  s = flowEvent(s, { type: 'tick', dt: 3 });
  expect(flowEvent(s, { type: 'start-solo' })).toEqual(s);
  s = flowEvent(s, { type: 'world-over' });
  s = flowEvent(s, { type: 'start' });
  expect(s.phase).toBe('lobby');
  expect(s.mode).toBe('duo');
});

test('start with a Spotter is a duo round', () => {
  expect(playing().mode).toBe('duo');
});

test('a phone leaving during a solo round is not "Spotter lost"', () => {
  let s = flowEvent(initialFlow(), { type: 'spotter', connected: true });
  s = flowEvent(s, { type: 'start-solo' });
  s = flowEvent(s, { type: 'tick', dt: 3 });
  s = flowEvent(s, { type: 'spotter', connected: false });
  expect(s.phase).toBe('playing');
  expect(s.spotterLost).toBe(false);
});
