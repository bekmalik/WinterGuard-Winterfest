"use client";
import { useCallback, useSyncExternalStore } from "react";

/** Current time rounded to `ms`, refreshed every `ms`. Null during SSR to avoid hydration drift. */
export function useNow(ms = 30_000): number | null {
  const subscribe = useCallback(
    (cb: () => void) => {
      const t = setInterval(cb, Math.min(ms, 5_000));
      return () => clearInterval(t);
    },
    [ms],
  );
  return useSyncExternalStore(
    subscribe,
    () => Math.floor(Date.now() / ms) * ms,
    () => null,
  );
}
