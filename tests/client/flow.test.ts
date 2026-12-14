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
