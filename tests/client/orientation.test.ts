import { landscapeHint } from '../../src/client/orientation';

test('landscapeHint is true for 390×844 and false for 844×390', () => {
  expect(landscapeHint(390, 844)).toBe(true);
  expect(landscapeHint(844, 390)).toBe(false);
});

test('a square screen gets no hint', () => {
  expect(landscapeHint(600, 600)).toBe(false);
});
