import type { Callout } from '../sim/spotterBot';

/** What the bot Spotter says for each callout: short English words, spoken by the browser's own voice. */
export const CALLOUT_TEXT: Record<Callout, string> = {
  left: 'Left',
  right: 'Right',
  up: 'Up',
  down: 'Down',
  wait: 'Wait!',
  go: 'Go',
};

export interface Speaker {
  say(c: Callout): void;
  /** Cuts off the line being spoken, without muting. Never throws. */
  stop(): void;
  setMuted(m: boolean): void;
  muted(): boolean;
}

function defaultUtterance(text: string): SpeechSynthesisUtterance {
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1.2;
  return u;
}

/**
 * Speaks callouts through `synth` (the page's speechSynthesis). Each new line cuts off the one still speaking, so
 * the Runner always hears the latest call. No synth, a blocked voice or any error means silence: speech never
 * throws and never logs.
 */
export function createSpeaker(
  synth: Pick<SpeechSynthesis, 'speak' | 'cancel'> | undefined,
  make: (text: string) => SpeechSynthesisUtterance = defaultUtterance,
): Speaker {
  let muted = false;
  const cancel = () => {
    try {
      synth?.cancel();
    } catch {
      // Silence is the fallback.
    }
  };
  return {
    say(c) {
      if (muted || !synth) return;
      cancel();
      try {
        synth.speak(make(CALLOUT_TEXT[c]));
      } catch {
        // Silence is the fallback.
      }
    },
    stop: cancel,
    setMuted(m) {
      muted = m;
      if (m) cancel();
    },
    muted: () => muted,
  };
}
