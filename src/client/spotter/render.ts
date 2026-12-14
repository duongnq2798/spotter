import type { Snapshot } from '../../net/snapshot';
import type { ArenaLayout } from '../../sim/arenas';
import { drawArena, drawCone, drawCore, drawPing, drawRunner, drawSentry, PALETTE, type View } from '../draw';
import type { Fit } from '../fit';

/** A tap the Spotter just made, drawn at once as local feedback before the host's ping comes back. */
export interface LocalRing {
  x: number;
  y: number;
  /** performance.now() / 1000 when tapped. */
  at: number;
}

export const LOCAL_RING_SECONDS = 0.5;

/**
 * Draws the Spotter's full map: walls, cones, sentries, cores, runner and live pings from the latest
 * snapshot, plus local tap rings. `sinceSnap` is seconds since the snapshot arrived, used to keep pings fading
 * smoothly between snapshots.
 */
export function renderSpotter(
  ctx: CanvasRenderingContext2D,
  dpr: number,
  f: Fit,
  layout: ArenaLayout,
  snap: Snapshot | null,
  sinceSnap: number,
  rings: readonly LocalRing[],
  now: number,
): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  const s = f.scale * dpr;
  ctx.setTransform(s, 0, 0, s, f.ox * dpr, f.oy * dpr);
  const v: View = { ctx, scale: f.scale };

  drawArena(v, layout);
  if (snap) {
    for (const [x, y] of snap.c) drawCore(v, x, y, now);
    for (const [x, y, fc] of snap.sn) drawCone(v, x, y, fc / 100, layout.walls);
    for (const [x, y, fc] of snap.sn) drawSentry(v, x, y, fc / 100);
    drawRunner(v, snap.r[0], snap.r[1], snap.f === 1);
    for (const [x, y, kind, age] of snap.p) drawPing(v, x, y, kind === 1 ? 'danger' : 'go', age / 10 + sinceSnap);
  }

  ctx.strokeStyle = PALETTE.text;
  for (const r of rings) {
    const t = (now - r.at) / LOCAL_RING_SECONDS;
    if (t < 0 || t >= 1) continue;
    ctx.globalAlpha = 1 - t;
    ctx.lineWidth = 2 / f.scale;
    ctx.beginPath();
    ctx.arc(r.x, r.y, (8 + 30 * t) / f.scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
