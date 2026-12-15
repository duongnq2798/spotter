// The game's own bots, bundled by capture.mjs (esbuild) and put into the live pages it records. Nothing here is
// part of the game: it only lets a script play a real round through the real controls.
import { ARENA_H, ARENA_W } from '../../src/sim/constants';
import { createRunnerBot, runnerBotInput } from '../../src/sim/runnerBot';
import { createSpotterBot, spotterBotStep } from '../../src/sim/spotterBot';
import { fitArena, worldToScreen } from '../../src/client/fit';

/** The phone page's map padding (src/client/spotter/main.ts, PADDING). */
const PHONE_PADDING = 8;

/** Where an arena point is on the phone page, in CSS px of the viewport, worked out as the page does for a tap. */
function toPhone(x: number, y: number): { x: number; y: number } | null {
  const map = document.getElementById('map');
  const top = document.getElementById('top');
  const status = document.getElementById('status');
  if (!map || !status || map.hidden) return null;
  const box = map.getBoundingClientRect();
  const fit = fitArena(box.width, box.height, PHONE_PADDING, { top: top && !top.hidden ? top.offsetHeight : 0, bottom: status.offsetHeight });
  const p = worldToScreen(fit, { x, y });
  return { x: box.left + p.x, y: box.top + p.y };
}

(window as unknown as { __bots: unknown }).__bots = {
  ARENA_W, ARENA_H, createRunnerBot, runnerBotInput, createSpotterBot, spotterBotStep, toPhone,
};
