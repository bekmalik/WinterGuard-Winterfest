"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { getClient } from "@/client";
import { createRefreshQueue } from "@/client/refreshQueue";

export interface Remote<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  /** Time of the last successful load. */
  syncedAt: number | null;
  refresh: () => Promise<void>;
}

interface State<T> {
  key: string;
  data: T | undefined;
  error: unknown;
  syncedAt: number | null;
  settled: boolean;
}

/**
 * Loads data through the client adapter and keeps it fresh: refetches on
 * adapter change events, window focus, reconnect and a slow poll (the API
 * adapter uses scoped Realtime plus polling and reconnect refetches).
 * `key` identifies the query; changing it starts a fresh load.
 */
export function useRemote<T>(key: string, load: () => Promise<T>, pollMs = 15_000): Remote<T> {
  const [state, setState] = useState<State<T>>({ key, data: undefined, error: null, syncedAt: null, settled: false });
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });
  const queueRef = useRef<ReturnType<typeof createRefreshQueue<T>> | null>(null);
  const refresh = useCallback(async () => { await queueRef.current?.refresh(); }, []);

  useEffect(() => {
    const queue = createRefreshQueue(() => loadRef.current(), (result) => {
      if ("data" in result) setState({ key, data: result.data, error: null, syncedAt: Date.now(), settled: true });
      else setState(s => ({ ...s, key, error: result.error, settled: true, data: s.key === key ? s.data : undefined }));
    });
    queueRef.current = queue;
    const kick = () => void queue.refresh();
    const first = setTimeout(kick, 0);
    const unsub = getClient().subscribe(kick);
    window.addEventListener("focus", kick);
    window.addEventListener("online", kick);
    const t = setInterval(() => document.visibilityState === "visible" && kick(), pollMs);
    return () => {
      queue.cancel();
      if (queueRef.current === queue) queueRef.current = null;
      clearTimeout(first);
      unsub();
      window.removeEventListener("focus", kick);
      window.removeEventListener("online", kick);
      clearInterval(t);
    };
  }, [key, pollMs]);

  const current = state.key === key;
  return {
    data: current ? state.data : undefined,
    error: current ? state.error : null,
    loading: !current || !state.settled,
    syncedAt: current ? state.syncedAt : null,
    refresh,
  };
}
