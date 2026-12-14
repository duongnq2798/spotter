import { ARENA_H, ARENA_W, LIGHT_RADIUS } from '../../sim/constants';
import type { World } from '../../sim/world';
import { drawArena, drawCone, drawCore, drawPing, drawRunner, drawSentry, fitCanvas, PALETTE, type View } from '../draw';

const PADDING = 16;

let dark: HTMLCanvasElement | null = null;

/** Scale and offset that fit the arena, centred, inside a w × h CSS-pixel box. */
function arenaFit(w: number, h: number) {
  const scale = Math.max(0.01, Math.min((w - 2 * PADDING) / ARENA_W, (h - 2 * PADDING) / ARENA_H));
  return { scale, ox: (w - ARENA_W * scale) / 2, oy: (h - ARENA_H * scale) / 2 };
}

/**
 * Draws the Runner's view: the arena and everything in it, then darkness everywhere except a soft circle of
 * LIGHT_RADIUS around the runner, then the pings on top of the darkness. With no world, just the background.
 */
export function renderRunner(canvas: HTMLCanvasElement, world: World | null, time: number): void {
  const ctx = canvas.getContext('2d')!;
  const { w, h, dpr } = fitCanvas(canvas);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (!world) return;

  const f = arenaFit(w, h);
  const s = f.scale * dpr;
  ctx.setTransform(s, 0, 0, s, f.ox * dpr, f.oy * dpr);
  const v: View = { ctx, scale: f.scale };
  const layout = world.setup.layout;

  drawArena(v, layout);
  for (const c of world.cores) drawCore(v, c.x, c.y, time);
  for (const sn of world.sentries) drawCone(v, sn.pos.x, sn.pos.y, sn.facing);
  for (const sn of world.sentries) drawSentry(v, sn.pos.x, sn.pos.y, sn.facing);
  drawRunner(v, world.runner.pos.x, world.runner.pos.y, world.runner.frozenFor > 0);

  // Darkness with a soft hole around the runner, drawn in device pixels on a second canvas.
  dark ??= document.createElement('canvas');
  if (dark.width !== canvas.width || dark.height !== canvas.height) {
    dark.width = canvas.width;
    dark.height = canvas.height;
  }
  const d = dark.getContext('2d')!;
  d.globalCompositeOperation = 'source-over';
  d.clearRect(0, 0, dark.width, dark.height);
  d.fillStyle = PALETTE.bg;
  d.fillRect(0, 0, dark.width, dark.height);
  const cx = (f.ox + world.runner.pos.x * f.scale) * dpr;
  const cy = (f.oy + world.runner.pos.y * f.scale) * dpr;
  const r = LIGHT_RADIUS * s;
  const g = d.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.65, 'rgba(0,0,0,0.95)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  d.globalCompositeOperation = 'destination-out';
  d.fillStyle = g;
  d.beginPath();
  d.arc(cx, cy, r, 0, Math.PI * 2);
  d.fill();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(dark, 0, 0);

  ctx.setTransform(s, 0, 0, s, f.ox * dpr, f.oy * dpr);
  for (const p of world.pings) drawPing(v, p.pos.x, p.pos.y, p.kind, p.age);
}
