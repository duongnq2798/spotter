import { createRng } from '../../src/sim/rng';
import { buildRound } from '../../src/sim/round';
import { createWorld, stepWorld } from '../../src/sim/world';
import { addPing } from '../../src/sim/pings';
import { TICK } from '../../src/sim/constants';
import { isRoomCode, makeRoomCode } from '../../src/net/roomCode';
import { parseMessage, utf8Length } from '../../src/net/protocol';
import { toSnapshot } from '../../src/net/snapshot';

test('room codes use only the alphabet and are 4 long', () => {
  const r = createRng(9);
  for (let i = 0; i < 100; i++) expect(isRoomCode(makeRoomCode(r))).toBe(true);
  expect(isRoomCode('AB1O')).toBe(false);
});

test('parseMessage accepts valid messages', () => {
  expect(parseMessage('{"type":"join","room":"ABCD","role":"spotter"}')).toEqual({ type: 'join', room: 'ABCD', role: 'spotter' });
  expect(parseMessage('{"type":"tap","x":10,"y":20}')).toEqual({ type: 'tap', x: 10, y: 20 });
  expect(parseMessage('{"type":"round","seed":7,"phase":"countdown","roundSeconds":90}'))
    .toEqual({ type: 'round', seed: 7, phase: 'countdown', roundSeconds: 90 });
  expect(parseMessage('{"type":"peer","role":"host","connected":false}')).toEqual({ type: 'peer', role: 'host', connected: false });
  expect(parseMessage('{"type":"error","reason":"room-full"}')).toEqual({ type: 'error', reason: 'room-full' });
});

test.each([
  'not json', '{"type":"nope"}', '{"type":"tap","x":"1","y":2}', '{"type":"tap","x":1e999,"y":2}',
  '{"type":"join","room":"abcd","role":"host"}', '{"type":"join","room":"ABCD","role":"admin"}',
  '{"type":"round","seed":7,"phase":"paused","roundSeconds":90}', '{"type":"error","reason":"whatever"}',
  '{"type":"snap","s":{"t":1}}', 'null', '[]', '42',
  JSON.stringify({ type: 'tap', x: 1, y: 2, pad: 'x'.repeat(5000) }),
])('parseMessage rejects %s', raw => expect(parseMessage(raw)).toBeNull());

test('a full snapshot is small and integer-only', () => {
  const w = createWorld(buildRound(5), { roundSeconds: 9 });
  for (let i = 0; i < 7 * 60; i++) stepWorld(w, { x: 1, y: 0.3 }, TICK);
  [1, 2, 3].forEach(i => addPing(w, { x: 300 * i, y: 300 }));
  const s = toSnapshot(w);
  const json = JSON.stringify({ type: 'snap', s });
  expect(json.length).toBeLessThan(1500);
  expect(json).not.toMatch(/\d\.\d/);
  expect(parseMessage(json)).not.toBeNull();
  expect(s.sn).toHaveLength(w.sentries.length);
  expect(s.c).toHaveLength(3);
  expect(s.p).toHaveLength(3);
});

test('utf8Length counts bytes, not UTF-16 units', () => {
  expect(utf8Length('a')).toBe(1);
  expect(utf8Length('é')).toBe(2);
  expect(utf8Length('😀')).toBe(4);
});
