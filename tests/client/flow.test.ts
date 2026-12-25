import { acceptsConfirm, flowEvent, INITIALS_GRACE_SECONDS, INITIALS_SECONDS, initialFlow, RESULTS_SECONDS, type FlowState } from '../../src/client/flow';
import { REPLAY_SECONDS } from '../../src/sim/replay';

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
  s = flowEvent(s, { type: 'world-over', qualifies: false });
  expect(s.phase).toBe('results');
  s = flowEvent(s, { type: 'tick', dt: 18 });
  expect(s.phase).toBe('lobby');
});

test('a round that does not qualify: replay 10 s, score 8 s, then the lobby (18 s)', () => {
  expect(REPLAY_SECONDS + RESULTS_SECONDS).toBe(18);
  let s = flowEvent(playing(), { type: 'world-over', qualifies: false });
  expect(s.stage).toBe('replay');
  s = flowEvent(s, { type: 'tick', dt: REPLAY_SECONDS });
  expect(s.stage).toBe('score');
  s = flowEvent(s, { type: 'tick', dt: RESULTS_SECONDS - 0.1 });
  expect(s.phase).toBe('results');
  s = flowEvent(s, { type: 'tick', dt: 0.1 });
  expect(s.phase).toBe('lobby');
});

test('a qualifying round: replay, then initials until initials-done, then score', () => {
  let s = flowEvent(playing(), { type: 'world-over', qualifies: true });
  s = flowEvent(s, { type: 'tick', dt: REPLAY_SECONDS });
  expect(s.stage).toBe('initials');
  expect(flowEvent(s, { type: 'start' })).toEqual(s); // Space confirms a letter, not the flow
  s = flowEvent(s, { type: 'tick', dt: 5 });
  s = flowEvent(s, { type: 'initials-done' });
  expect(s.stage).toBe('score');
  expect(s.stageTime).toBe(0);
  s = flowEvent(s, { type: 'tick', dt: RESULTS_SECONDS });
  expect(s.phase).toBe('lobby');
});

test('nobody enters initials: after INITIALS_SECONDS the score shows, then the lobby comes back', () => {
  expect(INITIALS_SECONDS).toBe(20);
  let s = flowEvent(playing(), { type: 'world-over', qualifies: true });
  s = flowEvent(s, { type: 'tick', dt: REPLAY_SECONDS });
  s = flowEvent(s, { type: 'tick', dt: INITIALS_SECONDS - 0.1 });
  expect(s.stage).toBe('initials');
  s = flowEvent(s, { type: 'tick', dt: 0.1 });
  expect(s.stage).toBe('score');
  s = flowEvent(s, { type: 'tick', dt: RESULTS_SECONDS });
  expect(s.phase).toBe('lobby');
});

test('start during the replay skips only the replay: into initials when qualifying, else the score', () => {
  let q = flowEvent(playing(), { type: 'world-over', qualifies: true });
  q = flowEvent(q, { type: 'tick', dt: 4 });
  q = flowEvent(q, { type: 'start' });
  expect(q.phase).toBe('results');
  expect(q.stage).toBe('initials');
  let n = flowEvent(playing(), { type: 'world-over', qualifies: false });
  n = flowEvent(n, { type: 'start' });
  expect(n.stage).toBe('score');
  n = flowEvent(n, { type: 'tick', dt: 1 });
  n = flowEvent(n, { type: 'start' });
  expect(n.phase).toBe('lobby');
});

test('initials-done outside the initials stage changes nothing; stage is null outside results', () => {
  let s = flowEvent(playing(), { type: 'world-over', qualifies: true });
  expect(flowEvent(s, { type: 'initials-done' })).toEqual(s);
  expect(initialFlow().stage).toBeNull();
  expect(playing().stage).toBeNull();
  s = flowEvent(s, { type: 'start' });
  s = flowEvent(s, { type: 'initials-done' });
  s = flowEvent(s, { type: 'start' });
  expect(s.phase).toBe('lobby');
  expect(s.stage).toBeNull();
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
  s = flowEvent(s, { type: 'world-over', qualifies: false });
  s = flowEvent(s, { type: 'start' }); // skips the replay
  expect(s.phase).toBe('results');
  expect(s.mode).toBe('solo');
  s = flowEvent(s, { type: 'start' });
  expect(s.phase).toBe('lobby');
  expect(s.mode).toBe('duo');
});

test('start with a Spotter is a duo round', () => {
  expect(playing().mode).toBe('duo');
});

test('a phone leaving during a solo round is not "Spotter lost"', () => {
  let s = flowEvent(initialFlow(), { type: 'start-solo' });
  s = flowEvent(s, { type: 'spotter', connected: true });
  s = flowEvent(s, { type: 'tick', dt: 3 });
  s = flowEvent(s, { type: 'spotter', connected: false });
  expect(s.phase).toBe('playing');
  expect(s.spotterLost).toBe(false);
});

test('with a phone connected, B (start-solo) does nothing: a slip must not take the round from the Spotter', () => {
  const s = flowEvent(initialFlow(), { type: 'spotter', connected: true });
  expect(flowEvent(s, { type: 'start-solo' })).toEqual(s);
});

test('initials take a confirm only after a short grace, so mashing Space past the replay cannot save "AAA"', () => {
  expect(INITIALS_GRACE_SECONDS).toBe(0.5);
  let s = flowEvent(playing(), { type: 'world-over', qualifies: true });
  expect(acceptsConfirm(s)).toBe(false); // replay
  s = flowEvent(s, { type: 'start' }); // the Space that skipped the replay
  expect(s.stage).toBe('initials');
  expect(acceptsConfirm(s)).toBe(false);
  s = flowEvent(s, { type: 'tick', dt: 0.49 });
  expect(acceptsConfirm(s)).toBe(false);
  s = flowEvent(s, { type: 'tick', dt: 0.02 });
  expect(acceptsConfirm(s)).toBe(true);

  // Steady mashing: a confirm that comes too early starts the grace again, however long it goes on.
  s = flowEvent(playing(), { type: 'world-over', qualifies: true });
  expect(flowEvent(s, { type: 'early-confirm' })).toEqual(s); // means nothing during the replay
  s = flowEvent(s, { type: 'start' });
  for (let i = 0; i < 20; i++) {
    s = flowEvent(s, { type: 'tick', dt: 0.25 }); // 5 s of four presses a second
    expect(acceptsConfirm(s)).toBe(false);
    s = flowEvent(s, { type: 'early-confirm' });
  }
  s = flowEvent(s, { type: 'tick', dt: 0.49 });
  expect(acceptsConfirm(s)).toBe(false);
  s = flowEvent(s, { type: 'tick', dt: 0.02 }); // a pause of half a second
  expect(acceptsConfirm(s)).toBe(true);
  s = flowEvent(s, { type: 'tick', dt: INITIALS_SECONDS });
  expect(s.stage).toBe('score'); // early presses do not hold the screen
});
