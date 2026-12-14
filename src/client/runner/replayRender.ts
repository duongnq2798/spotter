import type { Replay } from '../../sim/replay';
import { drawArena, drawCone, drawCore, drawPing, drawRunner, drawSentry, fitCanvas, PALETTE, type View } from '../draw';
import { fitArena } from '../fit';

const PADDING = 16;
/** Share of the screen height kept free at the top for the "Replay — what your Spotter saw" heading. */
const HEADING_SHARE = 0.1;

/**
 * Draws the replay as the Spotter saw the round: the whole arena fully lit (no darkness), cores, sentries with
 * their cones, the Runner's trail as a line, the Runner, and the pings as they were placed.
 */
export function renderReplay(canvas: HTMLCanvasElement, replay: Replay, time: number): void {
  const ctx = canvas.getContext('2d')!;
  const { w, h, dpr } = fitCanvas(canvas);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const f = fitArena(w, h, PADDING, { top: h * HEADING_SHARE, bottom: 0 });
  const s = f.scale * dpr;
  ctx.setTransform(s, 0, 0, s, f.ox * dpr, f.oy * dpr);
  const v: View = { ctx, scale: f.scale };
  const world = replay.world;
  const layout = world.setup.layout;

  drawArena(v, layout);
  for (const c of world.cores) drawCore(v, c.x, c.y, time);
  for (const sn of world.sentries) drawCone(v, sn.pos.x, sn.pos.y, sn.facing, layout.walls);
  for (const sn of world.sentries) drawSentry(v, sn.pos.x, sn.pos.y, sn.facing);

  // The trail, joined up to where the Runner is now so the line never lags behind it.
  const pos = world.runner.pos;
  if (replay.trail.length > 0) {
    ctx.save();
    ctx.strokeStyle = PALETTE.go;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = Math.max(4, 3 * f.scale) / f.scale;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(replay.trail[0].x, replay.trail[0].y);
    for (const p of replay.trail) ctx.lineTo(p.x, p.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    ctx.restore();
  }

  drawRunner(v, pos.x, pos.y, world.runner.frozenFor > 0);
  for (const p of world.pings) drawPing(v, p.pos.x, p.pos.y, p.kind, p.age);
}
