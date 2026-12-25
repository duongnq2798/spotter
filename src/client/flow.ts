import type { Phase } from '../net/protocol';
import { REPLAY_SECONDS } from '../sim/replay';

export const COUNTDOWN_SECONDS = 3;
/** The score panel's time, after the REPLAY_SECONDS replay (and the initials, when the score made the board). */
export const RESULTS_SECONDS = 8;
/** Longest wait for initials: nobody at the keyboard must not hold the screen (no staff action between pairs). */
export const INITIALS_SECONDS = 20;

/**
 * Initials take no confirm until Space has been left alone for this long: a player mashing Space past the replay must
 * not save "AAA" onto a public board. A confirm that comes too early starts the wait again.
 */
export const INITIALS_GRACE_SECONDS = 0.5;

/** The stages inside the `results` phase; the protocol's phase stays `results` throughout. */
export type ResultsStage = 'replay' | 'initials' | 'score';

export interface FlowState {
  phase: Phase;
  /** Seconds spent in the current phase. */
  phaseTime: number;
  spotterConnected: boolean;
  /** The Spotter dropped during a round; the round keeps going. */
  spotterLost: boolean;
  /** 'solo': the bot Spotter plays this round, and phones only watch. */
  mode: 'duo' | 'solo';
  /** Inside `results` only; null in every other phase. */
  stage: ResultsStage | null;
  stageTime: number;
  /** Seconds since the stage began, or since the last confirm that came too early. */
  quietTime: number;
  /** The round's score made the leaderboard, so results asks for initials after the replay. */
  qualifies: boolean;
}

export type FlowEvent =
  | { type: 'tick'; dt: number }
  | { type: 'start' }
  | { type: 'start-solo' }
  | { type: 'spotter'; connected: boolean }
  | { type: 'world-over'; qualifies: boolean }
  | { type: 'early-confirm' }
  | { type: 'initials-done' };

export function initialFlow(): FlowState {
  return {
    phase: 'lobby',
    phaseTime: 0,
    spotterConnected: false,
    spotterLost: false,
    mode: 'duo',
    stage: null,
    stageTime: 0,
    quietTime: 0,
    qualifies: false,
  };
}

function enter(s: FlowState, phase: Phase): FlowState {
  const lobby = phase === 'lobby';
  return {
    ...s,
    phase,
    phaseTime: 0,
    spotterLost: lobby ? false : s.spotterLost,
    mode: lobby ? 'duo' : s.mode,
    stage: phase === 'results' ? 'replay' : null,
    stageTime: 0,
    quietTime: 0,
    qualifies: phase === 'results' ? s.qualifies : false,
  };
}

function toStage(s: FlowState, stage: ResultsStage, carry = 0): FlowState {
  return { ...s, stage, stageTime: carry, quietTime: carry };
}

/** How long each results stage lasts before it moves on by itself. */
function stageLength(stage: ResultsStage): number {
  return stage === 'replay' ? REPLAY_SECONDS : stage === 'initials' ? INITIALS_SECONDS : RESULTS_SECONDS;
}

/** The stage after `stage`; null means the lobby. */
function nextStage(s: FlowState): ResultsStage | null {
  if (s.stage === 'replay') return s.qualifies ? 'initials' : 'score';
  if (s.stage === 'initials') return 'score';
  return null;
}

function advance(s: FlowState, carry = 0): FlowState {
  const next = nextStage(s);
  return next ? toStage(s, next, carry) : enter(s, 'lobby');
}

/** The Runner page's phase machine. Pure: returns a new state. */
export function flowEvent(s: FlowState, e: FlowEvent): FlowState {
  switch (e.type) {
    case 'tick': {
      let t = { ...s, phaseTime: s.phaseTime + e.dt, stageTime: s.stageTime + e.dt, quietTime: s.quietTime + e.dt };
      if (t.phase === 'countdown' && t.phaseTime >= COUNTDOWN_SECONDS) return enter(t, 'playing');
      // A long tick carries its spare time into the next stage, so 18 s of ticks always ends a non-qualifying round.
      while (t.phase === 'results' && t.stage && t.stageTime >= stageLength(t.stage)) {
        t = advance(t, t.stageTime - stageLength(t.stage));
      }
      return t;
    }
    case 'start':
      if (s.phase === 'lobby' && s.spotterConnected) return enter({ ...s, mode: 'duo' }, 'countdown');
      // In results: during the replay it skips the replay; in initials Space confirms a letter (the page handles it);
      // on the score panel it goes to the lobby.
      if (s.phase === 'results' && s.stage !== 'initials') return advance(s);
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
      return s.phase === 'playing' ? enter({ ...s, qualifies: e.qualifies }, 'results') : s;
    case 'early-confirm':
      return s.stage === 'initials' ? { ...s, quietTime: 0 } : s;
    case 'initials-done':
      return s.phase === 'results' && s.stage === 'initials' ? toStage(s, 'score') : s;
  }
}

/** Whether a confirm (Space, Enter, pad A) may move the initials on now. */
export function acceptsConfirm(s: FlowState): boolean {
  return s.stage === 'initials' && s.quietTime >= INITIALS_GRACE_SECONDS;
}
