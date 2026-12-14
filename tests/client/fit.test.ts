import { fitArena, screenToWorld, worldToScreen } from '../../src/client/fit';

test('portrait phone: the arena fits the width', () => {
  const f = fitArena(390, 844, 8);
  expect(1600 * f.scale).toBeCloseTo(390 - 16);
  expect(900 * f.scale).toBeLessThanOrEqual(844 - 16);
});

test('landscape screen: the arena fits the height', () => {
  const f = fitArena(2000, 600, 0);
  expect(900 * f.scale).toBeCloseTo(600);
});

test('screenToWorld inverts worldToScreen, and outside taps are null', () => {
  const f = fitArena(390, 844, 8);
  const w = { x: 1234, y: 321 };
  const back = screenToWorld(f, worldToScreen(f, w))!;
  expect(back.x).toBeCloseTo(1234);
  expect(back.y).toBeCloseTo(321);
  expect(screenToWorld(f, { x: 195, y: 5 })).toBeNull();
});

test('insets keep the arena clear of the top and bottom bars, and taps still map back', () => {
  const f = fitArena(2000, 600, 0, { top: 50, bottom: 50 });
  expect(900 * f.scale).toBeCloseTo(500);
  expect(f.oy).toBeCloseTo(50);
  const back = screenToWorld(f, worldToScreen(f, { x: 10, y: 890 }))!;
  expect(back.y).toBeCloseTo(890);
});
