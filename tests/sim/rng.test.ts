import { createRng, pick } from '../../src/sim/rng';

test('same seed gives the same sequence', () => {
  const a = createRng(42), b = createRng(42);
  expect([a(), a(), a()]).toEqual([b(), b(), b()]);
});

test('values are in [0, 1) and seeds differ', () => {
  const r = createRng(1);
  for (let i = 0; i < 1000; i++) {
    const v = r();
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThan(1);
  }
  expect(createRng(1)()).not.toEqual(createRng(2)());
});

test('pick returns an element of the list', () => {
  expect(['a', 'b', 'c']).toContain(pick(createRng(3), ['a', 'b', 'c']));
});
