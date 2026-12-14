import { CUE_NOTES, createSfx, type Cue } from '../../src/client/sfx';

interface FakeOsc {
  type: OscillatorType;
  freq: number;
  startAt: number | null;
  stopAt: number | null;
}

/** A stand-in for AudioContext that records every oscillator it makes and the master gain. */
function fakeAudio(opts: { resume?: () => Promise<void>; createOscillator?: () => never } = {}) {
  const oscs: FakeOsc[] = [];
  const gains: { value: number; to: unknown[] }[] = [];
  const destination = { name: 'destination' };
  const param = (target: { value: number }) => ({
    get value() {
      return target.value;
    },
    set value(v: number) {
      target.value = v;
    },
    setValueAtTime: (v: number) => void (target.value = v),
    linearRampToValueAtTime: () => {},
    cancelScheduledValues: () => {},
  });
  const ctx = {
    currentTime: 0,
    state: 'suspended',
    destination,
    resume: opts.resume ?? (() => Promise.resolve()),
    createGain() {
      const g = { value: 1, to: [] as unknown[] };
      gains.push(g);
      return { gain: param(g), connect: (n: unknown) => void g.to.push(n), disconnect: () => {} };
    },
    createOscillator:
      opts.createOscillator ??
      (() => {
        const o: FakeOsc = { type: 'sine', freq: 0, startAt: null, stopAt: null };
        oscs.push(o);
        const f = { value: 440 };
        return {
          get type() {
            return o.type;
          },
          set type(t: OscillatorType) {
            o.type = t;
          },
          frequency: {
            ...param(f),
            setValueAtTime: (v: number) => void (o.freq = v),
            set value(v: number) {
              o.freq = v;
            },
            get value() {
              return o.freq;
            },
          },
          connect: () => {},
          disconnect: () => {},
          start: (t: number) => void (o.startAt = t),
          stop: (t: number) => void (o.stopAt = t),
          onended: null,
        };
      }),
  };
  const make = vi.fn(() => ctx as unknown as AudioContext);
  return { ctx, make, oscs, gains, destination };
}

const CUES: Cue[] = ['count', 'go', 'core', 'spotted', 'ping-go', 'ping-danger', 'end'];

test('before unlock, nothing plays and no AudioContext is made', () => {
  const a = fakeAudio();
  const sfx = createSfx(a.make);
  sfx.play('core');
  expect(a.make).not.toHaveBeenCalled();
  expect(a.oscs).toHaveLength(0);
});

test('after unlock, core plays the notes in CUE_NOTES.core, through one master gain at 0.3', () => {
  const a = fakeAudio();
  const sfx = createSfx(a.make);
  sfx.unlock();
  sfx.unlock();
  expect(a.make).toHaveBeenCalledTimes(1);
  const master = a.gains[0];
  expect(master.value).toBeCloseTo(0.3);
  expect(master.to).toEqual([a.destination]);
  a.ctx.currentTime = 2;
  sfx.play('core');
  expect(a.oscs.map(o => ({ type: o.type, freq: o.freq }))).toEqual(CUE_NOTES.core.map(n => ({ type: n.type, freq: n.freq })));
  a.oscs.forEach((o, i) => {
    const n = CUE_NOTES.core[i];
    expect(o.startAt).toBeCloseTo(2 + n.start);
    expect(o.stopAt).toBeCloseTo(2 + n.start + n.dur);
  });
});

test('muted, nothing plays; unmuted, it plays again', () => {
  const a = fakeAudio();
  const sfx = createSfx(a.make);
  sfx.unlock();
  expect(sfx.muted()).toBe(false);
  sfx.setMuted(true);
  expect(sfx.muted()).toBe(true);
  sfx.play('core');
  expect(a.oscs).toHaveLength(0);
  sfx.setMuted(false);
  sfx.play('core');
  expect(a.oscs).toHaveLength(CUE_NOTES.core.length);
});

test('two core cues 10 ms apart start once; 60 ms apart, twice; another kind is not held back', () => {
  const a = fakeAudio();
  const sfx = createSfx(a.make);
  sfx.unlock();
  a.ctx.currentTime = 1;
  sfx.play('core');
  a.ctx.currentTime = 1.01;
  sfx.play('core');
  expect(a.oscs).toHaveLength(CUE_NOTES.core.length);
  sfx.play('spotted');
  expect(a.oscs).toHaveLength(CUE_NOTES.core.length + CUE_NOTES.spotted.length);
  a.ctx.currentTime = 1.06;
  sfx.play('core');
  expect(a.oscs).toHaveLength(2 * CUE_NOTES.core.length + CUE_NOTES.spotted.length);
});

test('no AudioContext, or a throwing make, resume or createOscillator: silence, never a throw', () => {
  const boom = () => {
    throw new Error('blocked');
  };
  const none = createSfx(undefined);
  expect(() => {
    none.unlock();
    none.play('go');
    none.setMuted(true);
  }).not.toThrow();

  const badMake = createSfx(boom);
  expect(() => {
    badMake.unlock();
    badMake.play('go');
  }).not.toThrow();

  const throwingResume = createSfx(fakeAudio({ resume: boom }).make);
  expect(() => {
    throwingResume.unlock();
    throwingResume.play('go');
  }).not.toThrow();

  const badOsc = createSfx(fakeAudio({ createOscillator: boom as () => never }).make);
  expect(() => {
    badOsc.unlock();
    badOsc.play('go');
  }).not.toThrow();
});

test('a resume that rejects (a relayed key is not a user gesture) stays silent', async () => {
  const unhandled = vi.fn();
  process.on('unhandledRejection', unhandled);
  try {
    const a = fakeAudio({ resume: () => Promise.reject(new Error('not allowed')) });
    const sfx = createSfx(a.make);
    expect(() => sfx.unlock()).not.toThrow();
    await new Promise(r => setTimeout(r, 0));
    expect(unhandled).not.toHaveBeenCalled();
  } finally {
    process.off('unhandledRejection', unhandled);
  }
});

test('every cue has notes, each with a volume in (0, 1], and ends by 0.6 s', () => {
  for (const c of CUES) {
    expect(CUE_NOTES[c].length).toBeGreaterThan(0);
    for (const n of CUE_NOTES[c]) {
      expect(n.start).toBeGreaterThanOrEqual(0);
      expect(n.dur).toBeGreaterThan(0);
      expect(n.gain).toBeGreaterThan(0);
      expect(n.gain).toBeLessThanOrEqual(1);
      expect(n.freq).toBeGreaterThan(0);
      expect(n.start + n.dur).toBeLessThanOrEqual(0.6);
    }
  }
  expect(Object.keys(CUE_NOTES).sort()).toEqual([...CUES].sort());
});
