import { isKeyMessage, keyChannelName, oneDeviceLink, RUNNER_KEYS } from '../../src/client/keyRelay';

test('only the Runner keys are passed on', () => {
  // Enter and Escape: entering initials after a round (Plan 4).
  for (const k of ['Space', 'KeyB', 'KeyM', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape'])
    expect(RUNNER_KEYS.has(k)).toBe(true);
  expect(RUNNER_KEYS.has('KeyQ')).toBe(false);
  expect(RUNNER_KEYS.has('Tab')).toBe(false);
});

test('isKeyMessage accepts only well-formed key messages', () => {
  expect(isKeyMessage({ type: 'spotter-key', code: 'KeyD', down: true, repeat: false })).toBe(true);
  expect(isKeyMessage({ type: 'spotter-key', code: '*', down: false, repeat: false })).toBe(true);
  expect(isKeyMessage({ type: 'spotter-key', code: 'KeyQ', down: true, repeat: false })).toBe(false);
  expect(isKeyMessage({ type: 'spotter-key', code: 'KeyD', down: 'yes', repeat: false })).toBe(false);
  expect(isKeyMessage({ type: 'other', code: 'KeyD', down: true, repeat: false })).toBe(false);
  expect(isKeyMessage('KeyD')).toBe(false);
  expect(isKeyMessage(null)).toBe(false);
});

test('the one-computer link opens the Spotter view on this page\'s own address, marked to pass keys on', () => {
  expect(oneDeviceLink('http://localhost:5173', 'TQ78')).toBe('http://localhost:5173/spotter.html?room=TQ78&one=1');
});

test('each room has its own key channel', () => {
  expect(keyChannelName('TQ78')).toBe('spotter-keys-TQ78');
  expect(keyChannelName('AB23')).not.toBe(keyChannelName('TQ78'));
});
