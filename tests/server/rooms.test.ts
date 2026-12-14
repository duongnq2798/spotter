import { RoomRegistry } from '../../server/rooms';

const host = (room = 'ABCD') => ({ type: 'join', room, role: 'host' } as const);
const spotter = (room = 'ABCD') => ({ type: 'join', room, role: 'spotter' } as const);

test('a host joins a free code', () => {
  const r = new RoomRegistry();
  expect(r.join('h1', host())).toEqual([{ to: 'h1', msg: { type: 'joined', role: 'host' } }]);
  expect(r.roleOf('h1')).toBe('host');
});

test('a second host on the same code gets room-taken', () => {
  const r = new RoomRegistry();
  r.join('h1', host());
  expect(r.join('h2', host())).toEqual([{ to: 'h2', msg: { type: 'error', reason: 'room-taken' } }]);
});

test('a spotter on a code with no host gets no-host', () => {
  const r = new RoomRegistry();
  expect(r.join('s1', spotter())).toEqual([{ to: 's1', msg: { type: 'error', reason: 'no-host' } }]);
});

test('a spotter pairs with the host and both are told', () => {
  const r = new RoomRegistry();
  r.join('h1', host());
  expect(r.join('s1', spotter())).toEqual([
    { to: 's1', msg: { type: 'joined', role: 'spotter' } },
    { to: 'h1', msg: { type: 'peer', role: 'spotter', connected: true } },
    { to: 's1', msg: { type: 'peer', role: 'host', connected: true } },
  ]);
  expect(r.peerOf('h1')).toBe('s1');
  expect(r.peerOf('s1')).toBe('h1');
});

test('a second spotter gets room-full and the first keeps its place', () => {
  const r = new RoomRegistry();
  r.join('h1', host());
  r.join('s1', spotter());
  expect(r.join('s2', spotter())).toEqual([{ to: 's2', msg: { type: 'error', reason: 'room-full' } }]);
  expect(r.peerOf('h1')).toBe('s1');
});

test('a spotter leaving frees the slot for a new spotter', () => {
  const r = new RoomRegistry();
  r.join('h1', host());
  r.join('s1', spotter());
  expect(r.leave('s1')).toEqual([{ to: 'h1', msg: { type: 'peer', role: 'spotter', connected: false } }]);
  expect(r.peerOf('h1')).toBeUndefined();
  expect(r.join('s2', spotter())[0]).toEqual({ to: 's2', msg: { type: 'joined', role: 'spotter' } });
});

test('a host leaving tells the spotter and frees the code', () => {
  const r = new RoomRegistry();
  r.join('h1', host());
  r.join('s1', spotter());
  expect(r.leave('h1')).toEqual([{ to: 's1', msg: { type: 'peer', role: 'host', connected: false } }]);
  expect(r.peerOf('s1')).toBeUndefined();
  expect(r.roleOf('s1')).toBeUndefined();
  expect(r.join('h2', host())).toEqual([{ to: 'h2', msg: { type: 'joined', role: 'host' } }]);
});

test('joining twice on one connection is a bad message', () => {
  const r = new RoomRegistry();
  r.join('h1', host());
  expect(r.join('h1', host('WXYZ'))).toEqual([{ to: 'h1', msg: { type: 'error', reason: 'bad-message' } }]);
});

test('leaving an unknown connection does nothing', () => {
  expect(new RoomRegistry().leave('nobody')).toEqual([]);
});
