import type { RunnerInput } from '../sim/world';

const LEFT = ['KeyA', 'ArrowLeft'];
const RIGHT = ['KeyD', 'ArrowRight'];
const UP = ['KeyW', 'ArrowUp'];
const DOWN = ['KeyS', 'ArrowDown'];

const any = (keys: ReadonlySet<string>, codes: readonly string[]) => codes.some(c => keys.has(c));

/** WASD and arrow keys (KeyboardEvent.code values) as a direction; diagonals are scaled to length 1. */
export function readKeyboard(keys: ReadonlySet<string>): RunnerInput {
  const x = (any(keys, RIGHT) ? 1 : 0) - (any(keys, LEFT) ? 1 : 0);
  const y = (any(keys, DOWN) ? 1 : 0) - (any(keys, UP) ? 1 : 0);
  const len = Math.hypot(x, y);
  return len > 1 ? { x: x / len, y: y / len } : { x, y };
}
