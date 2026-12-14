/** A point or a direction in arena units. */
export type Vec = { x: number; y: number };

/** An axis-aligned rectangle; x, y is the top-left corner. */
export type Rect = { x: number; y: number; w: number; h: number };

/** Small gap left between a circle and a wall after a collision, so float error never leaves them overlapping. */
const CONTACT_GAP = 1e-6;

export function dist(a: Vec, b: Vec): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** True when the circle overlaps the rectangle (touching exactly does not count). */
export function circleHitsRect(c: Vec, r: number, rect: Rect): boolean {
  const dx = c.x - clamp(c.x, rect.x, rect.x + rect.w);
  const dy = c.y - clamp(c.y, rect.y, rect.y + rect.h);
  return dx * dx + dy * dy < r * r;
}

/**
 * Moves one axis of a circle by `step`, stopping at the first wall it would overlap.
 * `axis` 'x' moves horizontally with the circle's y fixed, 'y' the other way round.
 */
function moveAxis(pos: Vec, r: number, step: number, axis: 'x' | 'y', walls: readonly Rect[]): Vec {
  if (step === 0) return pos;
  const moved = axis === 'x' ? { x: pos.x + step, y: pos.y } : { x: pos.x, y: pos.y + step };
  let limit = axis === 'x' ? moved.x : moved.y;
  const from = axis === 'x' ? pos.x : pos.y;
  for (const w of walls) {
    if (!circleHitsRect(moved, r, w)) continue;
    // Distance from the circle centre to the wall on the fixed axis decides how far the circle reaches along the moving one.
    const fixed = axis === 'x' ? pos.y : pos.x;
    const lo = axis === 'x' ? w.y : w.x;
    const hi = axis === 'x' ? w.y + w.h : w.x + w.w;
    const off = fixed - clamp(fixed, lo, hi);
    const reach = Math.sqrt(Math.max(0, r * r - off * off)) + CONTACT_GAP;
    const near = axis === 'x' ? w.x : w.y;
    const far = axis === 'x' ? w.x + w.w : w.y + w.h;
    // Never push the circle backwards past where it started this step.
    if (step > 0) limit = Math.min(limit, Math.max(from, near - reach));
    else limit = Math.max(limit, Math.min(from, far + reach));
  }
  return axis === 'x' ? { x: limit, y: pos.y } : { x: pos.x, y: limit };
}

/**
 * Moves a circle by `delta`, resolving x then y so it slides along walls.
 * Large moves are split into sub-steps of at most radius / 2 so the circle cannot tunnel through a thin wall.
 */
export function moveCircle(pos: Vec, radius: number, delta: Vec, walls: readonly Rect[]): Vec {
  const len = Math.hypot(delta.x, delta.y);
  const steps = len > radius / 2 ? Math.ceil(len / (radius / 2)) : 1;
  const sx = delta.x / steps;
  const sy = delta.y / steps;
  let p = { x: pos.x, y: pos.y };
  for (let i = 0; i < steps; i++) {
    p = moveAxis(p, radius, sx, 'x', walls);
    p = moveAxis(p, radius, sy, 'y', walls);
  }
  return p;
}

/** True when the segment a-b touches or crosses the rectangle (Liang–Barsky clip). */
export function segmentHitsRect(a: Vec, b: Vec, rect: Rect): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const p = [-dx, dx, -dy, dy];
  const q = [a.x - rect.x, rect.x + rect.w - a.x, a.y - rect.y, rect.y + rect.h - a.y];
  let t0 = 0;
  let t1 = 1;
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return false;
      continue;
    }
    const t = q[i] / p[i];
    if (p[i] < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
  }
  return t0 <= t1;
}

/** True when no wall blocks the straight line from a to b. */
export function hasLineOfSight(a: Vec, b: Vec, walls: readonly Rect[]): boolean {
  return !walls.some(w => segmentHitsRect(a, b, w));
}

/** Smallest absolute difference between two angles in radians, in [0, π]. */
export function angleDiff(a: number, b: number): number {
  const twoPi = 2 * Math.PI;
  const d = (((a - b) % twoPi) + twoPi) % twoPi;
  return d > Math.PI ? twoPi - d : d;
}

/** How far a ray from `origin` at `angle` travels before it enters a wall, capped at `max`. */
export function rayLength(origin: Vec, angle: number, max: number, walls: readonly Rect[]): number {
  const end = { x: origin.x + Math.cos(angle) * max, y: origin.y + Math.sin(angle) * max };
  const dx = end.x - origin.x;
  const dy = end.y - origin.y;
  let best = 1;
  for (const rect of walls) {
    const p = [-dx, dx, -dy, dy];
    const q = [origin.x - rect.x, rect.x + rect.w - origin.x, origin.y - rect.y, rect.y + rect.h - origin.y];
    let t0 = 0;
    let t1 = 1;
    let hit = true;
    for (let i = 0; i < 4 && hit; i++) {
      if (p[i] === 0) {
        if (q[i] < 0) hit = false;
        continue;
      }
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) hit = false;
        else if (t > t0) t0 = t;
      } else if (t < t0) hit = false;
      else if (t < t1) t1 = t;
    }
    if (hit && t0 < best) best = t0;
  }
  return best * max;
}
