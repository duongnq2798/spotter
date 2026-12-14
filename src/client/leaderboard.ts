/**
 * The big screen's leaderboard: kept on this device only, per the design. It stores 3 letters, a score, the mode and
 * a time stamp, and nothing else; it is never sent anywhere.
 */

export type BoardMode = 'duo' | 'solo';
export interface BoardEntry {
  initials: string;
  score: number;
  mode: BoardMode;
  /** Time stamp (ms); the earlier entry ranks higher on equal scores. */
  at: number;
}

export const BOARD_KEY = 'spotter.leaderboard.v1';
/** Entries kept per mode, and rows shown per mode. */
export const BOARD_KEEP = 10;
export const BOARD_SHOW = 5;

export interface BoardStorage {
  get(): string | null;
  set(v: string): void;
  clear(): void;
}

/** `localStorage` under BOARD_KEY; private browsing, a full quota or a missing store fall back to memory. */
export function localBoardStorage(ls: Storage | undefined): BoardStorage {
  let mem: string | null = null;
  return {
    get() {
      try {
        if (ls) return ls.getItem(BOARD_KEY);
      } catch {
        /* fall back to memory */
      }
      return mem;
    },
    set(v) {
      mem = v;
      try {
        ls?.setItem(BOARD_KEY, v);
      } catch {
        /* memory only */
      }
    },
    clear() {
      mem = null;
      try {
        ls?.removeItem(BOARD_KEY);
      } catch {
        /* memory only */
      }
    },
  };
}

export interface Board {
  entries(mode: BoardMode): BoardEntry[];
  qualifies(mode: BoardMode, score: number): boolean;
  /** Adds the entry; returns its 0-based rank in its mode (BOARD_KEEP or more when it did not make the list). */
  add(e: BoardEntry): number;
  reset(): void;
}

function isEntry(x: unknown): x is BoardEntry {
  if (typeof x !== 'object' || x === null) return false;
  const e = x as Record<string, unknown>;
  return (
    typeof e.initials === 'string' &&
    /^[A-Z?]{3}$/.test(e.initials) &&
    typeof e.score === 'number' &&
    Number.isInteger(e.score) &&
    e.score >= 0 &&
    (e.mode === 'duo' || e.mode === 'solo') &&
    typeof e.at === 'number' &&
    Number.isFinite(e.at)
  );
}

const byRank = (a: BoardEntry, b: BoardEntry): number => b.score - a.score || a.at - b.at;

function load(storage: BoardStorage): BoardEntry[] {
  let raw: string | null = null;
  try {
    raw = storage.get();
  } catch {
    return [];
  }
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    return Array.isArray(data) ? data.filter(isEntry) : [];
  } catch {
    return [];
  }
}

export function createBoard(storage: BoardStorage): Board {
  let all = trim(load(storage));

  function trim(list: BoardEntry[]): BoardEntry[] {
    const keep = (mode: BoardMode) => list.filter(e => e.mode === mode).sort(byRank).slice(0, BOARD_KEEP);
    return [...keep('duo'), ...keep('solo')];
  }
  function save(): void {
    try {
      storage.set(JSON.stringify(all));
    } catch {
      /* the board lives in memory for this session */
    }
  }
  const entries = (mode: BoardMode) => all.filter(e => e.mode === mode).sort(byRank);

  return {
    entries,
    qualifies(mode, score) {
      if (score < 1) return false;
      const list = entries(mode);
      // A new entry is the latest, so it ranks below any equal score.
      return list.length < BOARD_KEEP || score > list[BOARD_KEEP - 1].score;
    },
    add(e) {
      const sorted = [...entries(e.mode), e].sort(byRank);
      const rank = sorted.indexOf(e);
      all = trim([...all, e]);
      save();
      return rank;
    },
    reset() {
      all = [];
      try {
        storage.clear();
      } catch {
        /* nothing stored */
      }
    },
  };
}
