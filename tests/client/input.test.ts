import { readKeyboard } from '../../src/client/input';

test('diagonal keyboard input has length 1', () => {
  const v = readKeyboard(new Set(['KeyW', 'KeyD']));
  expect(Math.hypot(v.x, v.y)).toBeCloseTo(1);
  expect(readKeyboard(new Set(['ArrowLeft']))).toEqual({ x: -1, y: 0 });
});
