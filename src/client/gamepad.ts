import type { RunnerInput } from '../sim/world';

/** One pad, read once: axes and whether each button is pressed, in the browser's standard mapping. */
export interface PadSnapshot {
  axes: readonly number[];
  buttons: readonly boolean[];
}

/** Stick readings shorter than this are treated as zero (worn sticks rest a little off centre). */
export const PAD_DEADZONE = 0.25;
/** A stick pushed past this counts as one arrow press, for the initials. */
const STICK_PRESS = 0.6;

/** The Runner page key each pad press stands for. */
export type PadPress = 'Space' | 'KeyB' | 'KeyM' | 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight' | 'Escape';

// Standard mapping: 0 south (A / ✕), 1 east (B / ○), 3 north, 8 Back/Select, 9 Start, 12–15 d-pad up, down, left, right.
const BUTTON_PRESS: readonly [number, PadPress][] = [
  [0, 'Space'],
  [9, 'Space'],
  [1, 'KeyB'],
  [8, 'KeyM'],
  [3, 'Escape'],
  [12, 'ArrowUp'],
  [13, 'ArrowDown'],
  [14, 'ArrowLeft'],
  [15, 'ArrowRight'],
];
const UP = 12;
const DOWN = 13;
const LEFT = 14;
const RIGHT = 15;

/** The first connected pad, as a plain snapshot; null when there is none. */
export function firstPad(pads: readonly (Gamepad | null)[]): PadSnapshot | null {
  for (const p of pads) {
    if (!p || !p.connected) continue;
    return { axes: Array.from(p.axes), buttons: Array.from(p.buttons, b => b.pressed) };
  }
  return null;
}

const held = (p: PadSnapshot, i: number) => p.buttons[i] === true;
const axis = (p: PadSnapshot, i: number) => {
  const v = p.axes[i];
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
};

/** The Runner's direction from a pad: the d-pad if any of it is held, else the left stick past the deadzone. */
export function readPad(p: PadSnapshot | null): RunnerInput {
  if (!p) return { x: 0, y: 0 };
  const dx = (held(p, RIGHT) ? 1 : 0) - (held(p, LEFT) ? 1 : 0);
  const dy = (held(p, DOWN) ? 1 : 0) - (held(p, UP) ? 1 : 0);
  let x = dx;
  let y = dy;
  if (dx === 0 && dy === 0) {
    x = axis(p, 0);
    y = axis(p, 1);
    if (Math.hypot(x, y) < PAD_DEADZONE) return { x: 0, y: 0 };
  }
  const len = Math.hypot(x, y);
  return len > 1 ? { x: x / len, y: y / len } : { x, y };
}

/** Which arrows the left stick is pushed past STICK_PRESS towards. */
function stickArrows(p: PadSnapshot | null): Set<PadPress> {
  const out = new Set<PadPress>();
  if (!p) return out;
  const x = axis(p, 0);
  const y = axis(p, 1);
  if (x > STICK_PRESS) out.add('ArrowRight');
  if (x < -STICK_PRESS) out.add('ArrowLeft');
  if (y > STICK_PRESS) out.add('ArrowDown');
  if (y < -STICK_PRESS) out.add('ArrowUp');
  return out;
}

/**
 * The presses between two snapshots: buttons that went down, and stick directions newly past 0.6. Each key appears
 * at most once (A and Start together are one Space). A pad that has just appeared counts what it holds; a pad that
 * has gone gives nothing.
 */
export function padPresses(prev: PadSnapshot | null, now: PadSnapshot | null): PadPress[] {
  if (!now) return [];
  const out: PadPress[] = [];
  const add = (k: PadPress) => {
    if (!out.includes(k)) out.push(k);
  };
  for (const [i, k] of BUTTON_PRESS) if (held(now, i) && !(prev && held(prev, i))) add(k);
  const before = stickArrows(prev);
  for (const k of stickArrows(now)) if (!before.has(k)) add(k);
  return out;
}
