import type { Phase } from '../net/protocol';
import { REPLAY_SECONDS } from '../sim/replay';

export const COUNTDOWN_SECONDS = 3;
/** The score panel's time, after the REPLAY_SECONDS replay: results lasts both. */
export const RESULTS_SECONDS = 8;

export interface FlowState {
  phase: Phase;
  /** Seconds spent in the current phase. */
  phaseTime: number;
  spotterConnected: boolean;
  /** The Spotter dropped during a round; the round keeps going. */
  spotterLost: boolean;
  /** 'solo': the bot Spotter plays this round, and phones only watch. */
  mode: 'duo' | 'solo';
}

export type FlowEvent =
  | { type: 'tick'; dt: number }
  | { type: 'start' }
  | { type: 'start-solo' }
  | { type: 'spotter'; connected: boolean }
  | { type: 'world-over' };

export function initialFlow(): FlowState {
  return { phase: 'lobby', phaseTime: 0, spotterConnected: false, spotterLost: false, mode: 'duo' };
}

function enter(s: FlowState, phase: Phase): FlowState {
  const lobby = phase === 'lobby';
  return { ...s, phase, phaseTime: 0, spotterLost: lobby ? false : s.spotterLost, mode: lobby ? 'duo' : s.mode };
}

/** The Runner page's phase machine. Pure: returns a new state. */
export function flowEvent(s: FlowState, e: FlowEvent): FlowState {
  switch (e.type) {
    case 'tick': {
      const t = { ...s, phaseTime: s.phaseTime + e.dt };
      if (t.phase === 'countdown' && t.phaseTime >= COUNTDOWN_SECONDS) return enter(t, 'playing');
      if (t.phase === 'results' && t.phaseTime >= REPLAY_SECONDS + RESULTS_SECONDS) return enter(t, 'lobby');
      return t;
    }
    case 'start':
      if (s.phase === 'lobby' && s.spotterConnected) return enter({ ...s, mode: 'duo' }, 'countdown');
      // In results, the first start skips the replay to the score panel; the next one goes to the lobby.
      if (s.phase === 'results') return s.phaseTime < REPLAY_SECONDS ? { ...s, phaseTime: REPLAY_SECONDS } : enter(s, 'lobby');
      return s;
    case 'start-solo':
      // Only with no phone connected: a slip of the B key must not take the round away from a waiting Spotter.
      return s.phase === 'lobby' && !s.spotterConnected ? enter({ ...s, mode: 'solo' }, 'countdown') : s;
    case 'spotter':
      if (e.connected) return { ...s, spotterConnected: true, spotterLost: false };
      return {
        ...s,
        spotterConnected: false,
        spotterLost: s.mode === 'duo' && (s.phase === 'countdown' || s.phase === 'playing'),
      };
    case 'world-over':
      return s.phase === 'playing' ? enter(s, 'results') : s;
  }
}
