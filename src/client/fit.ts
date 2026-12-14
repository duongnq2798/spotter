import { ARENA_H, ARENA_W } from '../sim/constants';
import type { Vec } from '../sim/geometry';

/** Screen pixels per arena unit, and where the arena's top-left corner lands on screen. */
export interface Fit {
  scale: number;
  ox: number;
  oy: number;
}

/** Fits the whole ARENA_W × ARENA_H arena inside a screen box with `padding` on every side, centred. */
export function fitArena(screenW: number, screenH: number, padding: number): Fit {
  const scale = Math.max(0.001, Math.min((screenW - 2 * padding) / ARENA_W, (screenH - 2 * padding) / ARENA_H));
  return { scale, ox: (screenW - ARENA_W * scale) / 2, oy: (screenH - ARENA_H * scale) / 2 };
}

export function worldToScreen(f: Fit, p: Vec): Vec {
  return { x: f.ox + p.x * f.scale, y: f.oy + p.y * f.scale };
}

/** The arena point under a screen point, or null when the screen point is outside the arena. */
export function screenToWorld(f: Fit, p: Vec): Vec | null {
  const x = (p.x - f.ox) / f.scale;
  const y = (p.y - f.oy) / f.scale;
  return x >= 0 && y >= 0 && x <= ARENA_W && y <= ARENA_H ? { x, y } : null;
}
