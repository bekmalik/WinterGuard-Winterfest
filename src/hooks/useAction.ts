"use client";
import { useCallback, useState } from "react";
import { ApiError, errorMessage } from "@/client";

export function friendlyError(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 409 && e.code === "conflict") return "Someone else changed this record first. The latest version has been loaded; check it and try again.";
    if (e.status === 401) return "Your session has ended. Sign in again.";
    if (e.status === 403) return "The server refused this action for your role.";
  }
  return errorMessage(e);
}

/**
 * Wraps a mutation with pending + error state. Returns the result or undefined
 * on failure. `onSettled` runs after success and failure alike, so callers can
 * refetch (API_SPEC: re-fetch after 409; refresh after every mutation).
 */
export function useAction<A extends unknown[], R>(fn: (...args: A) => Promise<R>, onSettled?: () => void) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(
    async (...args: A): Promise<R | undefined> => {
      setPending(true);
      setError(null);
      try {
        return await fn(...args);
      } catch (e) {
        setError(friendlyError(e));
        return undefined;
      } finally {
        setPending(false);
        onSettled?.();
      }
    },
    [fn, onSettled],
  );
  return { run, pending, error, clearError: () => setError(null) };
}
