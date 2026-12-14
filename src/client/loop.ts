/**
 * Fixed-step clock: turns variable frame times into a whole number of simulation ticks, carrying the remainder.
 * A frame longer than `maxFrame` (a hidden or throttled tab) is clamped so the simulation never jumps far at once.
 */
export function createFixedStep(step: number, maxFrame: number): { advance(frameSeconds: number): number } {
  let acc = 0;
  return {
    advance(frameSeconds: number): number {
      acc += Math.min(Math.max(0, frameSeconds), maxFrame);
      // The small epsilon stops float error from losing a tick when acc is a whole number of steps.
      const ticks = Math.floor(acc / step + 1e-9);
      acc = Math.max(0, acc - ticks * step);
      return ticks;
    },
  };
}
