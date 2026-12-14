import type { ArenaLayout } from '../sim/arenas';
import {
  ARENA_H,
  ARENA_W,
  CORE_RADIUS,
  PING_LIFETIME,
  RUNNER_RADIUS,
  SENTRY_CONE,
  SENTRY_RANGE,
} from '../sim/constants';
import { rayLength, type Rect } from '../sim/geometry';
import type { PingKind } from '../sim/world';

/**
 * Shared colours, chosen from a colour-blind-safe set (Okabe–Ito hues) and lightened where needed to read on a
 * dark background. Sentries, cores, the runner and the two ping kinds also differ by shape.
 */
export const PALETTE = {
  bg: '#05070c',
  floor: '#0f1522',
  grid: '#172034',
  wall: '#4a5a7a',
  wallEdge: '#9fb3d9',
  runner: '#ffffff',
  runnerRing: '#56b4e9',
  frozen: '#8a94a6',
  sentry: '#d55e00',
  sentryEye: '#fff3e0',
  cone: 'rgba(213, 94, 0, 0.22)',
  core: '#f0e442',
  go: '#56b4e9',
  danger: '#e69f00',
  text: '#f4f6fb',
  dim: '#9aa6bd',
} as const;

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** A context already transformed to arena units, and how many screen pixels one arena unit is. */
export interface View {
  ctx: CanvasRenderingContext2D;
  scale: number;
}

/** At least `minPx` screen pixels, expressed in arena units, so glyphs stay visible on a small phone. */
const atLeast = (v: View, units: number, minPx: number) => Math.max(units, minPx / v.scale);

export function drawArena(v: View, layout: ArenaLayout): void {
  const { ctx } = v;
  ctx.fillStyle = PALETTE.floor;
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = atLeast(v, 1, 0.5);
  ctx.beginPath();
  for (let x = 100; x < ARENA_W; x += 100) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, ARENA_H);
  }
  for (let y = 100; y < ARENA_H; y += 100) {
    ctx.moveTo(0, y);
    ctx.lineTo(ARENA_W, y);
  }
  ctx.stroke();
  ctx.fillStyle = PALETTE.wall;
  ctx.strokeStyle = PALETTE.wallEdge;
  ctx.lineWidth = atLeast(v, 2, 1);
  for (const w of layout.walls) {
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeRect(w.x, w.y, w.w, w.h);
  }
}

/** Rays per cone: enough that the cut-off edge along a wall looks straight at booth-screen sizes. */
const CONE_RAYS = 32;

/** The sentry's vision cone, cut off where walls block sight, matching what the simulation counts as seen. */
export function drawCone(v: View, x: number, y: number, facing: number, walls: readonly Rect[]): void {
  const { ctx } = v;
  const origin = { x, y };
  ctx.fillStyle = PALETTE.cone;
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 0; i <= CONE_RAYS; i++) {
    const a = facing - SENTRY_CONE / 2 + (SENTRY_CONE * i) / CONE_RAYS;
    const len = rayLength(origin, a, SENTRY_RANGE, walls);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
  }
  ctx.closePath();
  ctx.fill();
}

/** Sentry: a filled hexagon with a light eye on the side it faces. */
export function drawSentry(v: View, x: number, y: number, facing: number): void {
  const { ctx } = v;
  const r = atLeast(v, 16, 8);
  ctx.fillStyle = PALETTE.sentry;
  ctx.strokeStyle = PALETTE.bg;
  ctx.lineWidth = atLeast(v, 2, 1);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = facing + (i * Math.PI) / 3;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.sentryEye;
  ctx.beginPath();
  ctx.arc(x + Math.cos(facing) * r * 0.5, y + Math.sin(facing) * r * 0.5, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
}

/** Core: a diamond that pulses gently. `time` is in seconds. */
export function drawCore(v: View, x: number, y: number, time: number): void {
  const { ctx } = v;
  const r = atLeast(v, CORE_RADIUS * 0.75, 7) * (1 + 0.08 * Math.sin(time * 4));
  ctx.fillStyle = PALETTE.core;
  ctx.strokeStyle = PALETTE.bg;
  ctx.lineWidth = atLeast(v, 2, 1);
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.7, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.7, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/** Runner: a white disc with a blue ring; grey with a broken ring while frozen. */
export function drawRunner(v: View, x: number, y: number, frozen: boolean): void {
  const { ctx } = v;
  const r = atLeast(v, RUNNER_RADIUS, 7);
  ctx.fillStyle = frozen ? PALETTE.frozen : PALETTE.runner;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.runnerRing;
  ctx.lineWidth = atLeast(v, 3, 2);
  ctx.setLineDash(frozen ? [r * 0.5, r * 0.4] : []);
  ctx.beginPath();
  ctx.arc(x, y, r + ctx.lineWidth, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

/**
 * Ping glyphs. "go" is a ring (two rings, the outer one widening); "danger" is a triangle with an
 * exclamation bar. Both fade out over PING_LIFETIME. `age` is in seconds.
 */
export function drawPing(v: View, x: number, y: number, kind: PingKind, age: number): void {
  const { ctx } = v;
  const alpha = Math.max(0, 1 - age / PING_LIFETIME);
  if (alpha <= 0) return;
  const r = atLeast(v, 30, 14);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineWidth = atLeast(v, 6, 3);
  if (kind === 'go') {
    ctx.strokeStyle = PALETTE.go;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    const grow = (age % 1) * r;
    ctx.globalAlpha = alpha * (1 - (age % 1));
    ctx.beginPath();
    ctx.arc(x, y, r + grow, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const s = r * 1.3;
    ctx.strokeStyle = PALETTE.danger;
    ctx.fillStyle = PALETTE.danger;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.lineTo(x + s * 0.95, y + s * 0.65);
    ctx.lineTo(x - s * 0.95, y + s * 0.65);
    ctx.closePath();
    ctx.stroke();
    ctx.fillRect(x - ctx.lineWidth / 2, y - s * 0.45, ctx.lineWidth, s * 0.6);
    ctx.fillRect(x - ctx.lineWidth / 2, y + s * 0.3, ctx.lineWidth, ctx.lineWidth);
  }
  ctx.restore();
}

/**
 * Sizes a canvas to its CSS box times devicePixelRatio. Returns the CSS size; the context is reset to
 * CSS-pixel units.
 */
export function fitCanvas(canvas: HTMLCanvasElement): { w: number; h: number; dpr: number } {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const bw = Math.max(1, Math.round(w * dpr));
  const bh = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  return { w, h, dpr };
}
