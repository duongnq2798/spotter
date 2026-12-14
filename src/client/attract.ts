/** Seconds an empty lobby waits before the big screen starts playing a demo round by itself. */
export const ATTRACT_AFTER_SECONDS = 20;

/** `idle`: seconds the lobby has been untouched; `demoSeed`: the seed of the demo round being shown. */
export type AttractState = { idle: number; demo: boolean; demoSeed: number };

export type AttractEvent =
  | { type: 'tick'; dt: number; lobby: boolean; spotter: boolean }
  | { type: 'input' }
  | { type: 'demo-over' };

export function initialAttract(seed: number): AttractState {
  return { idle: 0, demo: false, demoSeed: seed };
}

/**
 * Attract mode for a booth screen nobody is using. Pure: returns a new state. The demo runs only in the lobby with
 * no Spotter connected; any key or a Spotter joining ends it at once.
 */
export function attractEvent(s: AttractState, e: AttractEvent, after = ATTRACT_AFTER_SECONDS): AttractState {
  switch (e.type) {
    case 'tick': {
      if (!e.lobby || e.spotter) return { ...s, idle: 0, demo: false };
      if (s.demo) return s;
      const idle = s.idle + e.dt;
      return { ...s, idle, demo: idle >= after };
    }
    case 'input':
      return { ...s, idle: 0, demo: false };
    case 'demo-over':
      return { ...s, demoSeed: s.demoSeed + 1 };
  }
}
