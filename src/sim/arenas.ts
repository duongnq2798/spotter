import { ARENA_H, ARENA_W } from './constants';
import type { Rect, Vec } from './geometry';

/** One hand-made arena: walls, where the Runner starts, sentry patrol loops and places a core may appear. */
export interface ArenaLayout {
  name: string;
  walls: Rect[];
  spawn: Vec;
  /** Each route is a closed loop: the last waypoint leads back to the first. */
  sentryRoutes: Vec[][];
  coreSpots: Vec[];
}

const BORDER = 20;

const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const v = (x: number, y: number): Vec => ({ x, y });

/** The four outer walls, BORDER thick, on the arena edge. */
function border(): Rect[] {
  return [
    r(0, 0, ARENA_W, BORDER),
    r(0, ARENA_H - BORDER, ARENA_W, BORDER),
    r(0, 0, BORDER, ARENA_H),
    r(ARENA_W - BORDER, 0, BORDER, ARENA_H),
  ];
}

/**
 * Foundry: two partition walls split the arena into a left wing, a pillared middle hall and a right wing.
 * Each wing is cut into two rooms by a half wall with a gap; doorways join the wings to the hall.
 */
const FOUNDRY: ArenaLayout = {
  name: 'Foundry',
  walls: [
    ...border(),
    // left partition, doorways at y 200-300 and 600-700
    r(520, 20, 20, 180), r(520, 300, 20, 300), r(520, 700, 20, 180),
    // right partition, same doorways
    r(1060, 20, 20, 180), r(1060, 300, 20, 300), r(1060, 700, 20, 180),
    // left wing half wall, gap at x 200-320
    r(20, 440, 180, 20), r(320, 440, 200, 20),
    // right wing half wall, gap at x 1260-1380
    r(1080, 440, 180, 20), r(1380, 440, 200, 20),
    // four pillars around the hall centre
    r(690, 330, 50, 50), r(860, 330, 50, 50), r(690, 520, 50, 50), r(860, 520, 50, 50),
  ],
  spawn: v(800, 450),
  sentryRoutes: [
    [v(100, 100), v(440, 100), v(440, 360), v(100, 360)],
    [v(1160, 540), v(1500, 540), v(1500, 800), v(1160, 800)],
    [v(620, 120), v(980, 120), v(980, 780), v(620, 780)],
    [v(100, 540), v(440, 540), v(270, 800)],
    [v(1160, 100), v(1500, 360)],
  ],
  coreSpots: [
    v(150, 250), v(400, 200), v(150, 700), v(420, 650),
    v(1200, 250), v(1450, 180), v(1200, 700), v(1450, 650),
    v(800, 200), v(800, 700), v(620, 450), v(980, 450),
  ],
};

/**
 * Switchback: two long walls fold the arena into three bands joined at alternate ends, with a shortcut
 * through the upper wall. Staggered pillars break up each band.
 */
const SWITCHBACK: ArenaLayout = {
  name: 'Switchback',
  walls: [
    ...border(),
    // upper fold wall, shortcut gap at x 640-760, open at the right end
    r(20, 280, 620, 20), r(760, 280, 540, 20),
    // lower fold wall, open at the left end
    r(300, 580, 1280, 20),
    // top band pillars
    r(300, 120, 40, 80), r(700, 100, 40, 100), r(1100, 120, 40, 80),
    // middle band blocks
    r(500, 400, 80, 80), r(900, 400, 80, 80),
    // bottom band pillars
    r(400, 700, 40, 100), r(800, 680, 40, 100), r(1200, 700, 40, 100),
  ],
  spawn: v(740, 440),
  sentryRoutes: [
    [v(100, 60), v(1500, 60), v(1500, 240), v(100, 240)],
    [v(150, 340), v(1450, 340), v(1450, 540), v(150, 540)],
    [v(100, 640), v(1500, 640), v(1500, 840), v(100, 840)],
    [v(860, 360), v(1020, 360), v(1020, 520), v(860, 520)],
    [v(1440, 150), v(1440, 450)],
  ],
  coreSpots: [
    v(200, 160), v(500, 60), v(900, 160), v(1300, 60), v(700, 240),
    v(400, 500), v(1200, 440), v(1500, 440), v(60, 440),
    v(200, 760), v(600, 800), v(1000, 640), v(1400, 760),
  ],
};

/**
 * Atrium: a walled central room with a doorway on each side, a ring of open floor around it,
 * L-shaped screens in the four corners and four lone pillars.
 */
const ATRIUM: ArenaLayout = {
  name: 'Atrium',
  walls: [
    ...border(),
    // central room, 100-wide doorway in the middle of each side
    r(600, 300, 150, 20), r(850, 300, 150, 20),
    r(600, 580, 150, 20), r(850, 580, 150, 20),
    r(600, 300, 20, 100), r(600, 500, 20, 100),
    r(980, 300, 20, 100), r(980, 500, 20, 100),
    // corner L screens
    r(200, 180, 200, 20), r(200, 180, 20, 160),
    r(1200, 180, 200, 20), r(1380, 180, 20, 160),
    r(200, 700, 200, 20), r(200, 560, 20, 160),
    r(1200, 700, 200, 20), r(1380, 560, 20, 160),
    // lone pillars
    r(780, 120, 40, 40), r(780, 740, 40, 40), r(420, 430, 40, 40), r(1140, 430, 40, 40),
  ],
  spawn: v(800, 450),
  sentryRoutes: [
    [v(100, 100), v(1500, 100), v(1500, 800), v(100, 800)],
    [v(500, 240), v(1100, 240), v(1100, 660), v(500, 660)],
    [v(300, 260), v(520, 450), v(300, 640)],
    [v(1300, 260), v(1080, 450), v(1300, 640)],
  ],
  coreSpots: [
    v(280, 260), v(1320, 260), v(280, 640), v(1320, 640),
    v(800, 60), v(800, 840), v(60, 450), v(1540, 450),
    v(660, 360), v(940, 540), v(520, 160), v(1080, 740),
  ],
};

/** The hand-made arenas a round can be played in. Treat as read-only; `buildRound` hands out copies. */
export const LAYOUTS: readonly ArenaLayout[] = [FOUNDRY, SWITCHBACK, ATRIUM];
