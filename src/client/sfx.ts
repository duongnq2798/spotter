/** The game's sound cues. Each is a few oscillator notes made in code: no samples, no recordings. */
export type Cue = 'count' | 'go' | 'core' | 'spotted' | 'ping-go' | 'ping-danger' | 'end';

/** One oscillator note: `start` and `dur` in seconds from the cue's start, `gain` its peak volume (0–1). */
export interface Note {
  freq: number;
  type: OscillatorType;
  start: number;
  dur: number;
  gain: number;
}

/** The recipe for each cue. Every cue ends within 0.6 s, so cues never pile up into a drone. */
export const CUE_NOTES: Record<Cue, Note[]> = {
  // A short blip on each countdown number.
  count: [{ freq: 660, type: 'square', start: 0, dur: 0.12, gain: 0.35 }],
  // Rising two-step: the round is on.
  go: [
    { freq: 660, type: 'square', start: 0, dur: 0.1, gain: 0.35 },
    { freq: 990, type: 'square', start: 0.1, dur: 0.25, gain: 0.35 },
  ],
  // A bright chime for a core picked up.
  core: [
    { freq: 1047, type: 'triangle', start: 0, dur: 0.09, gain: 0.6 },
    { freq: 1568, type: 'triangle', start: 0.07, dur: 0.18, gain: 0.5 },
  ],
  // A falling buzz: a sentry saw the Runner.
  spotted: [
    { freq: 220, type: 'sawtooth', start: 0, dur: 0.18, gain: 0.5 },
    { freq: 147, type: 'sawtooth', start: 0.16, dur: 0.3, gain: 0.5 },
  ],
  // A soft high tick for a "go" ping.
  'ping-go': [{ freq: 1319, type: 'sine', start: 0, dur: 0.12, gain: 0.6 }],
  // Two quick low beeps for a "danger" ping.
  'ping-danger': [
    { freq: 392, type: 'square', start: 0, dur: 0.07, gain: 0.35 },
    { freq: 392, type: 'square', start: 0.11, dur: 0.07, gain: 0.35 },
  ],
  // Three falling notes at the end of the round.
  end: [
    { freq: 784, type: 'triangle', start: 0, dur: 0.14, gain: 0.55 },
    { freq: 587, type: 'triangle', start: 0.15, dur: 0.14, gain: 0.55 },
    { freq: 392, type: 'triangle', start: 0.3, dur: 0.28, gain: 0.55 },
  ],
};

export interface Sfx {
  play(c: Cue): void;
  unlock(): void;
  setMuted(m: boolean): void;
  muted(): boolean;
}

const MASTER_GAIN = 0.3;
/** The same cue starts at most once in this many seconds (many cores or pings in one tick make one sound). */
const SAME_CUE_GAP = 0.05;
/** How long each note takes to reach its volume. */
const ATTACK = 0.01;

/**
 * Sound effects through Web Audio. Nothing is made before `unlock()` (called on a key or pad press), since browsers
 * only start audio after a user gesture. A missing, blocked or failing AudioContext means silence: no call here
 * ever throws, and a refused resume is swallowed.
 */
export function createSfx(make: (() => AudioContext) | undefined): Sfx {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let muted = false;
  const lastAt = new Map<Cue, number>();

  const resume = () => {
    try {
      const p = ctx?.resume() as Promise<void> | undefined;
      p?.catch?.(() => {});
    } catch {
      // Silence is the fallback.
    }
  };

  const note = (c: AudioContext, out: GainNode, t0: number, n: Note) => {
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = n.type;
    osc.frequency.setValueAtTime(n.freq, t0 + n.start);
    const start = t0 + n.start;
    const end = start + n.dur;
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(n.gain, start + Math.min(ATTACK, n.dur / 4));
    env.gain.linearRampToValueAtTime(0, end);
    osc.connect(env);
    env.connect(out);
    osc.onended = () => {
      try {
        osc.disconnect();
        env.disconnect();
      } catch {
        // Already gone.
      }
    };
    osc.start(start);
    osc.stop(end);
  };

  return {
    unlock() {
      if (!make) return;
      if (!ctx) {
        try {
          const c = make();
          const g = c.createGain();
          g.gain.value = MASTER_GAIN;
          g.connect(c.destination);
          ctx = c;
          master = g;
        } catch {
          ctx = null;
          master = null;
          return;
        }
      }
      resume();
    },
    play(cue) {
      if (muted || !ctx || !master) return;
      try {
        const now = ctx.currentTime;
        const prev = lastAt.get(cue);
        if (prev !== undefined && now - prev < SAME_CUE_GAP && now >= prev) return;
        lastAt.set(cue, now);
        for (const n of CUE_NOTES[cue]) note(ctx, master, now, n);
      } catch {
        // Silence is the fallback.
      }
    },
    setMuted(m) {
      muted = m;
    },
    muted: () => muted,
  };
}
