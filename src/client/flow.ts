import type { Phase } from '../net/protocol';

export const COUNTDOWN_SECONDS = 3;
export const RESULTS_SECONDS = 8;

export interface FlowState {
  phase: Phase;
  /** Seconds spent in the current phase. */
  phaseTime: number;
  spotterConnected: boolean;
  /** The Spotter dropped during a round; the round keeps going. */
  spotterLost: boolean;
}

export type FlowEvent =
  | { type: 'tick'; dt: number }
  | { type: 'start' }
  | { type: 'spotter'; connected: boolean }
  | { type: 'world-over' };

export function initialFlow(): FlowState {
  return { phase: 'lobby', phaseTime: 0, spotterConnected: false, spotterLost: false };
}

function enter(s: FlowState, phase: Phase): FlowState {
  return { ...s, phase, phaseTime: 0, spotterLost: phase === 'lobby' ? false : s.spotterLost };
}

/** The Runner page's phase machine. Pure: returns a new state. */
export function flowEvent(s: FlowState, e: FlowEvent): FlowState {
  switch (e.type) {
    case 'tick': {
      const t = { ...s, phaseTime: s.phaseTime + e.dt };
      if (t.phase === 'countdown' && t.phaseTime >= COUNTDOWN_SECONDS) return enter(t, 'playing');
      if (t.phase === 'results' && t.phaseTime >= RESULTS_SECONDS) return enter(t, 'lobby');
      return t;
    }
    case 'start':
      if (s.phase === 'lobby' && s.spotterConnected) return enter(s, 'countdown');
      if (s.phase === 'results') return enter(s, 'lobby');
      return s;
    case 'spotter':
      if (e.connected) return { ...s, spotterConnected: true, spotterLost: false };
      return {
        ...s,
        spotterConnected: false,
        spotterLost: s.phase === 'countdown' || s.phase === 'playing',
      };
    case 'world-over':
      return s.phase === 'playing' ? enter(s, 'results') : s;
  }
}
