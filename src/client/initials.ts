/**
 * Entering 3-letter initials for the leaderboard, arcade style: the same five inputs work on a keyboard and a
 * gamepad. Typed letters are not read, because W/A/S/D are also the move keys.
 */

export interface InitialsState {
  /** Each letter as 0–25 (A–Z). */
  letters: [number, number, number];
  pos: 0 | 1 | 2;
  done: boolean;
}

export type InitialsInput = 'up' | 'down' | 'left' | 'right' | 'confirm';

export function initialInitials(): InitialsState {
  return { letters: [0, 0, 0], pos: 0, done: false };
}

export function initialsEvent(s: InitialsState, i: InitialsInput): InitialsState {
  if (s.done) return s;
  const letters: [number, number, number] = [...s.letters];
  switch (i) {
    case 'up':
    case 'down':
      letters[s.pos] = (letters[s.pos] + (i === 'up' ? 1 : 25)) % 26;
      return { ...s, letters };
    case 'left':
      return { ...s, pos: Math.max(0, s.pos - 1) as 0 | 1 | 2 };
    case 'right':
      return { ...s, pos: Math.min(2, s.pos + 1) as 0 | 1 | 2 };
    case 'confirm':
      return s.pos === 2 ? { ...s, done: true } : { ...s, pos: (s.pos + 1) as 0 | 1 | 2 };
  }
}

export function initialsText(s: InitialsState): string {
  return s.letters.map(n => String.fromCharCode(65 + n)).join('');
}

/**
 * A short list for a public screen, not an exhaustive filter: the obvious slurs and swear words three letters can
 * spell. A blocked entry is saved as "???".
 */
const BLOCKED_INITIALS: ReadonlySet<string> = new Set([
  'ASS', 'CUM', 'CNT', 'DIK', 'DIX', 'FAG', 'FCK', 'FUC', 'FUK', 'FUQ', 'KKK', 'KYS', 'NGA', 'NGR', 'NIG', 'SEX', 'SHT', 'TIT',
]);

export function safeInitials(text: string): string {
  return BLOCKED_INITIALS.has(text.toUpperCase()) ? '???' : text.toUpperCase();
}
