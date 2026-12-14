"use client";
import { useMemo, useSyncExternalStore } from "react";

/** Same-tab change notification for localStorage writes made by this app. */
export const LOCAL_EVENT = "wg-local";
export function notifyLocal() {
  window.dispatchEvent(new Event(LOCAL_EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(LOCAL_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(LOCAL_EVENT, cb);
  };
}

/** Reads a JSON value from localStorage and re-renders when it changes. */
export function useStored<T>(key: string, fallback: T): T {
  const raw = useSyncExternalStore(
    subscribe,
    () => { try { return localStorage.getItem(key); } catch { return null; } },
    () => null,
  );
  return useMemo(() => {
    if (raw === null) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
    // fallback is a constant default; only raw matters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw]);
}

/** True once mounted in the browser. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}
