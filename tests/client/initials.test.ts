import { initialInitials, initialsEvent, initialsText, safeInitials, type InitialsInput } from '../../src/client/initials';

const run = (...inputs: InitialsInput[]) => inputs.reduce(initialsEvent, initialInitials());

test('starts at "AAA" on the first letter', () => {
  expect(initialsText(initialInitials())).toBe('AAA');
  expect(initialInitials().pos).toBe(0);
});

test('up and down cycle the current letter and wrap', () => {
  expect(initialsText(run('up'))).toBe('BAA');
  expect(initialsText(run('down'))).toBe('ZAA');
  expect(initialsText(run('down', 'up'))).toBe('AAA');
});

test('left and right move between letters and stop at the ends', () => {
  expect(run('left').pos).toBe(0);
  expect(run('right', 'right', 'right').pos).toBe(2);
  expect(initialsText(run('right', 'up', 'up'))).toBe('ACA');
});

test('confirm moves on; the third confirm finishes', () => {
  const s = run('up', 'confirm', 'confirm', 'down', 'confirm');
  expect(s.done).toBe(true);
  expect(initialsText(s)).toBe('BAZ');
  expect(run('confirm', 'confirm', 'confirm').done).toBe(true);
  expect(initialsText(run('confirm', 'confirm', 'confirm'))).toBe('AAA');
});

test('after done nothing changes', () => {
  const s = run('confirm', 'confirm', 'confirm');
  for (const i of ['up', 'down', 'left', 'right', 'confirm'] as const) expect(initialsEvent(s, i)).toEqual(s);
});

test('blocked initials are saved as ???; others pass through', () => {
  expect(safeInitials('ABC')).toBe('ABC');
  expect(safeInitials('kkk')).toBe('???');
  expect(safeInitials('KKK')).toBe('???');
});
