/**
 * Two players on one computer: the Spotter view opened from the lobby link passes the Runner's keys back to the big
 * screen, because a key press goes only to the window that has the focus, and the Spotter's window takes it with
 * every click on the map.
 */

/** Keys the Runner uses; only these are passed on. */
export const RUNNER_KEYS: ReadonlySet<string> = new Set([
  'Space', 'KeyB', 'KeyM', 'Enter', 'Escape',
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
]);

/** `code` '*' with `down` false: the Spotter window lost the focus, so every key it passed on is up. */
export interface KeyMessage {
  type: 'spotter-key';
  code: string;
  down: boolean;
  repeat: boolean;
}

export function isKeyMessage(data: unknown): data is KeyMessage {
  if (typeof data !== 'object' || data === null) return false;
  const m = data as Record<string, unknown>;
  return (
    m.type === 'spotter-key' &&
    typeof m.code === 'string' &&
    (RUNNER_KEYS.has(m.code) || (m.code === '*' && m.down === false)) &&
    typeof m.down === 'boolean' &&
    typeof m.repeat === 'boolean'
  );
}

/** The Spotter view for a second window on this computer: the page's own address, not the one phones use. */
export function oneDeviceLink(origin: string, code: string): string {
  return `${origin}/spotter.html?room=${code}&one=1`;
}

/** Same-origin channel the two windows of one room share. */
export function keyChannelName(code: string): string {
  return `spotter-keys-${code}`;
}
