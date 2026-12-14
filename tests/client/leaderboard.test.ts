import { BOARD_KEEP, createBoard, localBoardStorage, type BoardEntry, type BoardStorage } from '../../src/client/leaderboard';

function memory(initial: string | null = null): BoardStorage & { value: string | null } {
  const m = {
    value: initial,
    get: () => m.value,
    set: (v: string) => {
      m.value = v;
    },
    clear: () => {
      m.value = null;
    },
  };
  return m;
}
const e = (initials: string, score: number, at: number, mode: 'duo' | 'solo' = 'duo'): BoardEntry => ({ initials, score, mode, at });

test('sorted by score, and on equal scores the earlier entry ranks higher', () => {
  const b = createBoard(memory());
  b.add(e('AAA', 3, 1));
  b.add(e('BBB', 7, 2));
  b.add(e('CCC', 3, 0));
  expect(b.entries('duo').map(x => x.initials)).toEqual(['BBB', 'CCC', 'AAA']);
});

test('keeps 10 per mode, and pairs and solo apart', () => {
  const b = createBoard(memory());
  for (let i = 1; i <= 12; i++) b.add(e('AAA', i, i));
  b.add(e('SOL', 50, 99, 'solo'));
  expect(BOARD_KEEP).toBe(10);
  expect(b.entries('duo')).toHaveLength(10);
  expect(b.entries('duo').at(-1)!.score).toBe(3);
  expect(b.entries('solo').map(x => x.initials)).toEqual(['SOL']);
  expect(b.entries('duo').some(x => x.initials === 'SOL')).toBe(false);
});

test('qualifies: never for 0, only when the score would make the top 10', () => {
  const b = createBoard(memory());
  expect(b.qualifies('duo', 0)).toBe(false);
  expect(b.qualifies('duo', 1)).toBe(true);
  for (let i = 1; i <= 10; i++) b.add(e('AAA', i + 2, i));
  expect(b.qualifies('duo', 3)).toBe(false); // ties the 10th, which is older
  expect(b.qualifies('duo', 4)).toBe(true);
  expect(b.qualifies('solo', 1)).toBe(true);
});

test('add returns the 0-based rank in its mode', () => {
  const b = createBoard(memory());
  expect(b.add(e('AAA', 5, 1))).toBe(0);
  expect(b.add(e('BBB', 9, 2))).toBe(0);
  expect(b.add(e('CCC', 1, 3))).toBe(2);
  expect(b.add(e('DDD', 1, 4, 'solo'))).toBe(0);
});

test('a round trip through storage gives the same board', () => {
  const s = memory();
  const b = createBoard(s);
  b.add(e('AAA', 5, 1));
  b.add(e('SOL', 2, 2, 'solo'));
  const again = createBoard(s);
  expect(again.entries('duo')).toEqual(b.entries('duo'));
  expect(again.entries('solo')).toEqual(b.entries('solo'));
});

test('corrupt JSON reads as an empty board; malformed entries are dropped', () => {
  expect(createBoard(memory('{not json')).entries('duo')).toEqual([]);
  const stored = JSON.stringify([e('ab1', 5, 1), e('AAA', -2, 2), { initials: 'BBB', score: 4, mode: 'other', at: 3 }, e('CCC', 4, 4)]);
  const b = createBoard(memory(stored));
  expect(b.entries('duo').map(x => x.initials)).toEqual(['CCC']);
});

test('a storage that throws: the board works in memory and never throws', () => {
  const broken: BoardStorage = {
    get: () => {
      throw new Error('SecurityError');
    },
    set: () => {
      throw new Error('QuotaExceeded');
    },
    clear: () => {
      throw new Error('SecurityError');
    },
  };
  const b = createBoard(localBoardStorage(undefined));
  b.add(e('AAA', 3, 1));
  expect(b.entries('duo')).toHaveLength(1);
  const c = createBoard(broken);
  expect(() => c.add(e('AAA', 3, 1))).not.toThrow();
  expect(c.entries('duo')).toHaveLength(1);
  expect(() => c.reset()).not.toThrow();
  const throwingLs = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); }, removeItem: () => { throw new Error('x'); } } as unknown as Storage;
  const d = createBoard(localBoardStorage(throwingLs));
  expect(() => d.add(e('AAA', 3, 1))).not.toThrow();
  expect(d.entries('duo')).toHaveLength(1);
});

test('reset empties the board and the storage', () => {
  const s = memory();
  const b = createBoard(s);
  b.add(e('AAA', 3, 1));
  b.reset();
  expect(b.entries('duo')).toEqual([]);
  expect(createBoard(s).entries('duo')).toEqual([]);
});
