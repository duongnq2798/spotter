/**
 * True when the screen is portrait (taller than wide), so the Spotter page suggests turning the phone sideways.
 * The map itself is never rotated: it keeps the Runner screen's orientation, so "go left" means the same on both.
 */
export function landscapeHint(width: number, height: number): boolean {
  return height > width;
}
