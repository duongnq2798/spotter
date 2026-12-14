import type { Rng } from '../sim/rng';

/** No I, L, O, 0 or 1, so a code read off a screen cannot be mistyped. */
export const ROOM_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ROOM_CODE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/;

export function makeRoomCode(rng: Rng): string {
  let code = '';
  for (let i = 0; i < 4; i++) code += ROOM_ALPHABET[Math.floor(rng() * ROOM_ALPHABET.length)];
  return code;
}

export function isRoomCode(s: string): boolean {
  return ROOM_CODE.test(s);
}
