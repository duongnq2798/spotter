import { CALLOUT_TEXT, createSpeaker } from '../../src/client/speech';

/** A stand-in for speechSynthesis that records what it was asked to do, in order. */
function fakeSynth() {
  const calls: string[] = [];
  const synth = {
    speak: vi.fn((u: SpeechSynthesisUtterance) => void calls.push(`speak:${u.text}`)),
    cancel: vi.fn(() => void calls.push('cancel')),
  };
  return { synth, calls };
}

const make = (text: string) => ({ text }) as SpeechSynthesisUtterance;

test('a fake synth records the text of each callout', () => {
  const { synth, calls } = fakeSynth();
  const speaker = createSpeaker(synth, make);
  speaker.say('left');
  speaker.say('wait');
  expect(calls.filter(c => c.startsWith('speak:'))).toEqual(['speak:Left', 'speak:Wait!']);
});

test('every callout has short English text', () => {
  expect(CALLOUT_TEXT).toEqual({ left: 'Left', right: 'Right', up: 'Up', down: 'Down', wait: 'Wait!', go: 'Go' });
});

test('muted, say speaks nothing; unmuted again, it speaks', () => {
  const { synth } = fakeSynth();
  const speaker = createSpeaker(synth, make);
  expect(speaker.muted()).toBe(false);
  speaker.setMuted(true);
  expect(speaker.muted()).toBe(true);
  speaker.say('go');
  expect(synth.speak).not.toHaveBeenCalled();
  speaker.setMuted(false);
  speaker.say('go');
  expect(synth.speak).toHaveBeenCalledTimes(1);
});

test('with no speechSynthesis, say and setMuted do not throw', () => {
  const speaker = createSpeaker(undefined, make);
  expect(() => speaker.say('left')).not.toThrow();
  expect(() => speaker.setMuted(true)).not.toThrow();
  expect(speaker.muted()).toBe(true);
});

test('a throwing speak (or cancel, or utterance maker) does not throw', () => {
  const boom = () => {
    throw new Error('blocked');
  };
  expect(() => createSpeaker({ speak: boom, cancel: () => {} }, make).say('up')).not.toThrow();
  expect(() => createSpeaker({ speak: () => {}, cancel: boom }, make).say('up')).not.toThrow();
  expect(() => createSpeaker({ speak: () => {}, cancel: () => {} }, boom).say('up')).not.toThrow();
});

test('two say calls: cancel comes before the second line', () => {
  const { synth, calls } = fakeSynth();
  const speaker = createSpeaker(synth, make);
  speaker.say('left');
  speaker.say('right');
  expect(calls.slice(calls.indexOf('speak:Left') + 1)).toEqual(['cancel', 'speak:Right']);
});

test('the default utterance speaks at rate 1.2', () => {
  class FakeUtterance {
    rate = 1;
    constructor(public text: string) {}
  }
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  try {
    const spoken: { text: string; rate: number }[] = [];
    createSpeaker({ speak: u => void spoken.push(u as unknown as FakeUtterance), cancel: () => {} }).say('down');
    expect(spoken).toEqual([expect.objectContaining({ text: 'Down', rate: 1.2 })]);
  } finally {
    vi.unstubAllGlobals();
  }
});

test('stop cancels the line being spoken but does not mute', () => {
  const { synth, calls } = fakeSynth();
  const speaker = createSpeaker(synth, make);
  speaker.say('left');
  speaker.stop();
  expect(calls[calls.length - 1]).toBe('cancel');
  expect(speaker.muted()).toBe(false);
  speaker.say('go');
  expect(calls[calls.length - 1]).toBe('speak:Go');
});

test('stop never throws: no synth, or a throwing cancel', () => {
  expect(() => createSpeaker(undefined, make).stop()).not.toThrow();
  const boom = () => {
    throw new Error('blocked');
  };
  expect(() => createSpeaker({ speak: () => {}, cancel: boom }, make).stop()).not.toThrow();
});
