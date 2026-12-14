import { contrastRatio, THEME } from '../../src/client/theme';

test('contrastRatio follows WCAG 2: black on white is 21, a colour on itself is 1', () => {
  expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 2);
  expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 2);
  expect(contrastRatio('#56b4e9', '#56b4e9')).toBeCloseTo(1, 5);
});

test('every theme colour is #rrggbb, and the shipped theme names no event', () => {
  for (const [name, c] of Object.entries(THEME.colors)) expect(c, name).toMatch(/^#[0-9a-f]{6}$/i);
  expect(THEME.eventName).toBeNull();
});

test('text reaches 4.5:1 against the background', () => {
  for (const k of ['text', 'dim'] as const) expect(contrastRatio(THEME.colors[k], THEME.colors.bg), k).toBeGreaterThanOrEqual(4.5);
});

test('game marks reach 3:1 against the floor', () => {
  for (const k of ['go', 'danger', 'core', 'sentry', 'runner'] as const)
    expect(contrastRatio(THEME.colors[k], THEME.colors.floor), k).toBeGreaterThanOrEqual(3);
});
