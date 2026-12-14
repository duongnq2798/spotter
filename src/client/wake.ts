interface WakeLockLike {
  released: boolean;
  release(): Promise<void>;
}

/**
 * Keeps the phone screen on with a screen wake lock until the returned stop function is called. The browser drops
 * the lock whenever the page is hidden, so it is requested again each time the page becomes visible. Without
 * `wakeLock` (plain-HTTP LAN pages are not a secure context) it does nothing; a refused request is ignored.
 */
export function keepAwake(
  nav: { wakeLock?: { request(type: 'screen'): Promise<WakeLockLike> } },
  doc: Pick<Document, 'visibilityState' | 'addEventListener'>,
): () => void {
  const wakeLock = nav.wakeLock;
  if (!wakeLock) return () => {};
  let stopped = false;
  let lock: WakeLockLike | null = null;
  let pending = false;
  const stopListening = new AbortController();

  const request = () => {
    if (stopped || pending || doc.visibilityState !== 'visible' || (lock && !lock.released)) return;
    pending = true;
    wakeLock.request('screen').then(
      l => {
        pending = false;
        lock = l;
        if (stopped) void l.release().catch(() => {});
      },
      () => {
        pending = false;
      },
    );
  };

  doc.addEventListener('visibilitychange', request, { signal: stopListening.signal });
  request();

  return () => {
    if (stopped) return;
    stopped = true;
    stopListening.abort();
    if (lock && !lock.released) void lock.release().catch(() => {});
  };
}
