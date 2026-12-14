import { isRoomCode } from './roomCode';
import type { Snapshot } from './snapshot';

export const MAX_MESSAGE_BYTES = 4096;

export type Role = 'host' | 'spotter';
export type Phase = 'lobby' | 'countdown' | 'playing' | 'results';
export type RelayError = 'room-taken' | 'room-full' | 'no-host' | 'bad-message';

export type JoinMsg = { type: 'join'; room: string; role: Role };
export type RelayMsg =
  | { type: 'joined'; role: Role }
  | { type: 'error'; reason: RelayError }
  | { type: 'peer'; role: Role; connected: boolean };
export type HostMsg =
  | { type: 'round'; seed: number; phase: Phase; roundSeconds: number }
  | { type: 'snap'; s: Snapshot };
export type SpotterMsg = { type: 'tap'; x: number; y: number };
export type AnyMsg = JoinMsg | RelayMsg | HostMsg | SpotterMsg;

const ROLES: readonly string[] = ['host', 'spotter'];
const PHASES: readonly string[] = ['lobby', 'countdown', 'playing', 'results'];
const ERRORS: readonly string[] = ['room-taken', 'room-full', 'no-host', 'bad-message'];
/** Generous caps on snapshot lists, far above what a round produces, so a forged snapshot stays small. */
const MAX_SENTRIES = 16;
const MAX_CORES = 16;
const MAX_PINGS = 8;

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isInt = (v: unknown): v is number => Number.isInteger(v);
const isIntTuple = (v: unknown, n: number): boolean => Array.isArray(v) && v.length === n && v.every(isInt);
const isList = (v: unknown, max: number, item: (x: unknown) => boolean): boolean =>
  Array.isArray(v) && v.length <= max && v.every(item);

function isSnapshot(v: unknown): v is Snapshot {
  if (!isObj(v)) return false;
  return isInt(v.t) && isInt(v.lives) && isInt(v.score) && isIntTuple(v.r, 2) && (v.f === 0 || v.f === 1) &&
    isList(v.sn, MAX_SENTRIES, x => isIntTuple(x, 3)) &&
    isList(v.c, MAX_CORES, x => isIntTuple(x, 2)) &&
    isList(v.p, MAX_PINGS, x => isIntTuple(x, 4) && ((x as number[])[2] === 0 || (x as number[])[2] === 1));
}

const encoder = new TextEncoder();

/** Size of a text frame on the wire: UTF-8 bytes, not UTF-16 units (an 'é' is 2 bytes, an emoji 4). */
export function utf8Length(text: string): number {
  return encoder.encode(text).length;
}

/** Parses one message from the wire. Returns null for anything that is not exactly a known message. */
export function parseMessage(raw: string): AnyMsg | null {
  if (typeof raw !== 'string' || raw.length > MAX_MESSAGE_BYTES || utf8Length(raw) > MAX_MESSAGE_BYTES) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObj(v)) return null;
  switch (v.type) {
    case 'join':
      return typeof v.room === 'string' && isRoomCode(v.room) && ROLES.includes(v.role as string)
        ? { type: 'join', room: v.room, role: v.role as Role } : null;
    case 'joined':
      return ROLES.includes(v.role as string) ? { type: 'joined', role: v.role as Role } : null;
    case 'error':
      return ERRORS.includes(v.reason as string) ? { type: 'error', reason: v.reason as RelayError } : null;
    case 'peer':
      return ROLES.includes(v.role as string) && typeof v.connected === 'boolean'
        ? { type: 'peer', role: v.role as Role, connected: v.connected } : null;
    case 'round':
      return isInt(v.seed) && PHASES.includes(v.phase as string) && isNum(v.roundSeconds) && v.roundSeconds > 0
        ? { type: 'round', seed: v.seed as number, phase: v.phase as Phase, roundSeconds: v.roundSeconds } : null;
    case 'snap':
      return isSnapshot(v.s) ? { type: 'snap', s: v.s } : null;
    case 'tap':
      return isNum(v.x) && isNum(v.y) ? { type: 'tap', x: v.x, y: v.y } : null;
    default:
      return null;
  }
}
