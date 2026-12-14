import { LAYOUTS, type ArenaLayout } from './arenas';
import { createRng, pick } from './rng';

export interface RoundSetup {
  seed: number;
  layoutIndex: number;
  /** A deep copy of the chosen layout, safe to change without touching LAYOUTS. */
  layout: ArenaLayout;
}

/** Chooses the arena for a round from its seed; the same seed always gives the same setup. */
export function buildRound(seed: number): RoundSetup {
  const rng = createRng(seed);
  const layoutIndex = pick(rng, LAYOUTS.map((_, i) => i));
  return { seed, layoutIndex, layout: structuredClone(LAYOUTS[layoutIndex]) };
}
