import { angleDiff, hasLineOfSight, moveCircle } from '../../src/sim/geometry';

const wall = { x: 100, y: 0, w: 20, h: 200 };

test('moveCircle stops at a wall and keeps sliding along it', () => {
  const p = moveCircle({ x: 80, y: 50 }, 12, { x: 30, y: 10 }, [wall]);
  expect(p.x).toBeLessThanOrEqual(100 - 12);
  expect(p.y).toBeCloseTo(60);
});

test('moveCircle does not tunnel through a thin wall on a large delta', () => {
  const p = moveCircle({ x: 80, y: 50 }, 12, { x: 200, y: 0 }, [wall]);
  expect(p.x).toBeLessThanOrEqual(88);
});

test('line of sight is blocked by a wall and clear around it', () => {
  expect(hasLineOfSight({ x: 50, y: 100 }, { x: 200, y: 100 }, [wall])).toBe(false);
  expect(hasLineOfSight({ x: 50, y: 250 }, { x: 200, y: 250 }, [wall])).toBe(true);
});

test('angleDiff wraps around', () => {
  expect(angleDiff(0.1, 2 * Math.PI - 0.1)).toBeCloseTo(0.2);
});
