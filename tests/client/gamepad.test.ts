import { firstPad, PAD_DEADZONE, padPresses, readPad, type PadSnapshot } from '../../src/client/gamepad';

/** A standard-mapping pad snapshot: 4 axes and 17 buttons, with the given axes and pressed buttons. */
function pad(axes: number[] = [0, 0, 0, 0], pressed: number[] = []): PadSnapshot {
  return { axes: [...axes, 0, 0, 0, 0].slice(0, 4), buttons: Array.from({ length: 17 }, (_, i) => pressed.includes(i)) };
}

/** A browser Gamepad-like object. */
function gp(index: number, connected: boolean, axes: number[], pressed: number[]): Gamepad {
  return {
    index,
    id: `pad ${index}`,
    connected,
    mapping: 'standard',
    timestamp: 0,
    axes,
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i), touched: false, value: pressed.includes(i) ? 1 : 0 })),
  } as unknown as Gamepad;
}

test('the deadzone is 0.25: a stick at 0.2 reads as zero', () => {
  expect(PAD_DEADZONE).toBe(0.25);
  expect(readPad(pad([0.2, 0]))).toEqual({ x: 0, y: 0 });
  expect(readPad(pad([0, -0.2]))).toEqual({ x: 0, y: 0 });
  const v = readPad(pad([1, 0]));
  expect(v.x).toBeCloseTo(1);
  expect(v.y).toBeCloseTo(0);
});

test('the d-pad wins over the stick', () => {
  // Stick pushed left, d-pad right (15): the d-pad decides.
  expect(readPad(pad([-1, 0], [15]))).toEqual({ x: 1, y: 0 });
  expect(readPad(pad([0, 1], [12]))).toEqual({ x: 0, y: -1 });
});

test('diagonal length is at most 1, for the stick and the d-pad', () => {
  const s = readPad(pad([1, 1]));
  expect(Math.hypot(s.x, s.y)).toBeLessThanOrEqual(1 + 1e-9);
  expect(Math.hypot(s.x, s.y)).toBeCloseTo(1);
  const d = readPad(pad([0, 0], [12, 14]));
  expect(Math.hypot(d.x, d.y)).toBeCloseTo(1);
  expect(d.x).toBeLessThan(0);
  expect(d.y).toBeLessThan(0);
});

test('firstPad skips nulls and disconnected pads, and reads buttons as booleans', () => {
  expect(firstPad([])).toBeNull();
  expect(firstPad([null, gp(1, false, [1, 0], [0])])).toBeNull();
  const p = firstPad([null, gp(1, false, [1, 0], [0]), gp(2, true, [0.5, -0.5], [1]), gp(3, true, [-1, 0], [0])]);
  expect(p).not.toBeNull();
  expect(p!.axes).toEqual([0.5, -0.5]);
  expect(p!.buttons[1]).toBe(true);
  expect(p!.buttons[0]).toBe(false);
  expect(p!.buttons.every(b => typeof b === 'boolean')).toBe(true);
});

test('presses are rising edges only', () => {
  const up = pad();
  const a = pad([0, 0], [0]);
  expect(padPresses(up, a)).toEqual(['Space']);
  expect(padPresses(a, a)).toEqual([]);
  expect(padPresses(a, up)).toEqual([]);
  expect(padPresses(up, pad([0, 0], [9]))).toEqual(['Space']);
  expect(padPresses(up, pad([0, 0], [3]))).toEqual(['Escape']);
});

test('button 1 gives KeyB and button 8 gives KeyM', () => {
  expect(padPresses(pad(), pad([0, 0], [1]))).toEqual(['KeyB']);
  expect(padPresses(pad(), pad([0, 0], [8]))).toEqual(['KeyM']);
});

test('the d-pad, or the stick crossing 0.6, gives arrow presses once', () => {
  expect(padPresses(pad(), pad([0, 0], [12]))).toEqual(['ArrowUp']);
  expect(padPresses(pad(), pad([0, 0], [13]))).toEqual(['ArrowDown']);
  expect(padPresses(pad(), pad([0, 0], [14]))).toEqual(['ArrowLeft']);
  expect(padPresses(pad(), pad([0, 0], [15]))).toEqual(['ArrowRight']);
  expect(padPresses(pad([0.5, 0]), pad([0.7, 0]))).toEqual(['ArrowRight']);
  expect(padPresses(pad([0.7, 0]), pad([0.9, 0]))).toEqual([]);
  expect(padPresses(pad(), pad([0, -0.8]))).toEqual(['ArrowUp']);
  expect(padPresses(pad(), pad([-0.8, 0.8]))).toEqual(expect.arrayContaining(['ArrowLeft', 'ArrowDown']));
  // The d-pad and the stick in the same direction on the same tick: one press.
  expect(padPresses(pad(), pad([0.9, 0], [15]))).toEqual(['ArrowRight']);
});

test('a pad that is new counts its held buttons as presses; null gives no presses and zero input', () => {
  expect(padPresses(null, pad([0, 0], [0]))).toEqual(['Space']);
  expect(padPresses(pad([1, 0], [0, 1]), null)).toEqual([]);
  expect(padPresses(null, null)).toEqual([]);
  expect(readPad(null)).toEqual({ x: 0, y: 0 });
});
