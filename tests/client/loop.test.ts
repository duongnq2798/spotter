import { createFixedStep } from '../../src/client/loop';

test('fixed step clamps a long frame to 0.25 s', () => {
  const s = createFixedStep(1 / 60, 0.25);
  expect(s.advance(1.0)).toBe(15);
  expect(s.advance(1 / 120)).toBe(0);
  expect(s.advance(1 / 120)).toBe(1);
});
