import { keepAwake } from '../../src/client/wake';

/** A fake wake lock: the system releases it when the page is hidden, as browsers do. */
function fakeLocks() {
  const locks: { released: boolean; release(): Promise<void> }[] = [];
  const nav = {
    wakeLock: {
      request: vi.fn(async (_type: 'screen') => {
        const lock = { released: false, release: async () => void (lock.released = true) };
        locks.push(lock);
        return lock;
      }),
    },
  };
  return { nav, locks };
}

function fakeDoc() {
  const listeners: (() => void)[] = [];
  const doc = {
    visibilityState: 'visible' as DocumentVisibilityState,
    addEventListener: (type: string, fn: () => void, opts?: { signal?: AbortSignal }) => {
      if (type !== 'visibilitychange') return;
      listeners.push(() => {
        if (!opts?.signal?.aborted) fn();
      });
    },
  };
  const show = (state: DocumentVisibilityState) => {
    doc.visibilityState = state;
    listeners.forEach(l => l());
  };
  return { doc: doc as unknown as Pick<Document, 'visibilityState' | 'addEventListener'>, show };
}

const flush = () => new Promise(r => setTimeout(r, 0));

test('keepAwake requests a screen lock and requests again after the page is hidden and shown', async () => {
  const { nav, locks } = fakeLocks();
  const { doc, show } = fakeDoc();
  keepAwake(nav, doc);
  await flush();
  expect(nav.wakeLock.request).toHaveBeenCalledTimes(1);
  expect(nav.wakeLock.request).toHaveBeenCalledWith('screen');
  locks[0].released = true;
  show('hidden');
  await flush();
  expect(nav.wakeLock.request).toHaveBeenCalledTimes(1);
  show('visible');
  await flush();
  expect(nav.wakeLock.request).toHaveBeenCalledTimes(2);
});

test('keepAwake without wakeLock does nothing and does not throw', () => {
  const { doc, show } = fakeDoc();
  const stop = keepAwake({}, doc);
  expect(() => show('visible')).not.toThrow();
  expect(() => stop()).not.toThrow();
});

test('the stop function releases the lock and stops requesting', async () => {
  const { nav, locks } = fakeLocks();
  const { doc, show } = fakeDoc();
  const stop = keepAwake(nav, doc);
  await flush();
  stop();
  await flush();
  expect(locks[0].released).toBe(true);
  show('hidden');
  show('visible');
  await flush();
  expect(nav.wakeLock.request).toHaveBeenCalledTimes(1);
});

test('a refused request (battery saver, hidden page) is ignored', async () => {
  const nav = { wakeLock: { request: vi.fn(() => Promise.reject(new Error('NotAllowedError'))) } };
  const { doc } = fakeDoc();
  keepAwake(nav, doc);
  await flush();
  expect(nav.wakeLock.request).toHaveBeenCalledTimes(1);
});
