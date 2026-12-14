/** Coalesce overlapping refreshes without discarding every slow response. */
export function createRefreshQueue<T>(load: () => Promise<T>, publish: (result: { data: T } | { error: unknown }) => void) {
  let running: Promise<void> | null = null;
  let queued = false;
  let cancelled = false;
  async function drain() {
    do {
      queued = false;
      try {
        const data = await load();
        if (!cancelled) publish({ data });
      } catch (error) {
        if (!cancelled) publish({ error });
      }
    } while (queued && !cancelled);
  }
  return {
    refresh(): Promise<void> {
      if (cancelled) return Promise.resolve();
      if (running) { queued = true; return running; }
      running = drain().finally(() => { running = null; });
      return running;
    },
    cancel() { cancelled = true; queued = false; },
  };
}
