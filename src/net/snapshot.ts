import type { World } from '../sim/world';

/**
 * What the Spotter needs to draw one frame, as integers only.
 * t: time left in tenths of a second; r: runner x, y; f: 1 while frozen;
 * sn: sentries [x, y, facing in centi-radians]; c: cores [x, y];
 * p: pings [x, y, kind (0 = go, 1 = danger), age in tenths of a second].
 */
export interface Snapshot {
  t: number;
  lives: number;
  score: number;
  r: [number, number];
  f: 0 | 1;
  sn: [number, number, number][];
  c: [number, number][];
  p: [number, number, 0 | 1, number][];
}

const round = Math.round;

export function toSnapshot(w: World): Snapshot {
  return {
    t: round(w.timeLeft * 10),
    lives: w.lives,
    score: w.score,
    r: [round(w.runner.pos.x), round(w.runner.pos.y)],
    f: w.runner.frozenFor > 0 ? 1 : 0,
    sn: w.sentries.map(s => [round(s.pos.x), round(s.pos.y), round(s.facing * 100)]),
    c: w.cores.map(c => [round(c.x), round(c.y)]),
    p: w.pings.map(p => [round(p.pos.x), round(p.pos.y), p.kind === 'danger' ? 1 : 0, round(p.age * 10)]),
  };
}
