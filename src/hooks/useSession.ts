"use client";
import { useSyncExternalStore } from "react";
import { getServerSession, getSession, subscribeSession, type SessionState } from "@/client/session";

export function useSession(): SessionState {
  return useSyncExternalStore(subscribeSession, getSession, getServerSession);
}

export function useUserId(): string | null {
  const s = useSession();
  return s.status === "signedIn" ? s.userId : null;
}
