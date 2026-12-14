"use client";
import type { Role } from "./types";
import { DATA_SOURCE, getClient } from "./index";
import { errorMessage } from "./errors";
import { DEFAULT_DEMO_SESSION, getDemoSession } from "./mock/demoSession";

/**
 * Who is signed in. API mode: Supabase Auth session + GET /api/me (the server
 * decides role and resourceId). Demo mode: the labelled demo identity.
 */
export type SessionState =
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "misconfigured"; missing: string[] }
  | { status: "error"; message: string }
  | { status: "signedIn"; userId: string; email: string | null; role: Role; resourceId: string | null };

const serverState: SessionState = { status: "loading" };
let state: SessionState = serverState;
let generation = 0;
const listeners = new Set<() => void>();
let started = false;

function set(next: SessionState) {
  state = next;
  listeners.forEach((l) => l());
}

export function missingPublicConfig(): string[] {
  return [
    !process.env.NEXT_PUBLIC_SUPABASE_URL && "NEXT_PUBLIC_SUPABASE_URL",
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY && "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  ].filter(Boolean) as string[];
}

async function supabase() {
  const { browserSupabase } = await import("@/lib/supabase/browser");
  return browserSupabase();
}

async function loadMe(email: string | null, userId: string, expectedGeneration: number) {
  try {
    const me = await getClient().me();
    if (generation !== expectedGeneration || me.userId !== userId) return;
    set({ status: "signedIn", userId: me.userId, email, role: me.role, resourceId: me.resourceId });
  } catch (e) {
    if (generation !== expectedGeneration) return;
    set({ status: "error", message: errorMessage(e) });
  }
}

function demoState(): SessionState {
  const d = typeof window === "undefined" ? DEFAULT_DEMO_SESSION : getDemoSession();
  return { status: "signedIn", userId: "demo", email: null, role: d.role, resourceId: d.resourceId };
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  if (DATA_SOURCE === "demo") {
    set(demoState());
    window.addEventListener("wg-local", () => set(demoState()));
    window.addEventListener("storage", () => set(demoState()));
    return;
  }
  const missing = missingPublicConfig();
  if (missing.length) return set({ status: "misconfigured", missing });
  void supabase().then((db) => {
    let currentUser: string | null = null;
    // INITIAL_SESSION fires first, so this also restores a saved session.
    db.auth.onAuthStateChange((event, session) => {
      const uid = session?.user.id ?? null;
      if (!uid) {
        generation++;
        currentUser = null;
        return set({ status: "signedOut" });
      }
      if (uid === currentUser && event === "TOKEN_REFRESHED") return;
      currentUser = uid;
      const expectedGeneration = ++generation;
      set({ status: "loading" });
      // Defer: calling the API inside the callback can deadlock supabase-js.
      setTimeout(() => void loadMe(session?.user.email ?? null, uid, expectedGeneration), 0);
    });
  });
}

export function subscribeSession(cb: () => void) {
  start();
  listeners.add(cb);
  return () => listeners.delete(cb);
}
export const getSession = () => state;
export const getServerSession = (): SessionState => serverState;

export async function signIn(email: string, password: string): Promise<string | null> {
  const db = await supabase();
  const { error } = await db.auth.signInWithPassword({ email, password });
  return error ? error.message : null;
}

export async function signOut() {
  if (DATA_SOURCE === "demo") return;
  generation++;
  set({ status: "loading" });
  const db = await supabase();
  const { error } = await db.auth.signOut({ scope: "local" });
  if (error) {
    set({ status: "error", message: errorMessage(error) });
    return;
  }
  set({ status: "signedOut" });
}

export async function retrySession() {
  if (DATA_SOURCE === "demo") return set(demoState());
  const expectedGeneration = ++generation;
  const db = await supabase();
  const { data } = await db.auth.getUser();
  if (generation !== expectedGeneration) return;
  if (!data.user) return set({ status: "signedOut" });
  set({ status: "loading" });
  await loadMe(data.user.email ?? null, data.user.id, expectedGeneration);
}

/** localStorage key scoped to data source and signed-in user (outbox, saved report IDs). */
export function scopedKey(base: string, userId: string) {
  return `${base}:${DATA_SOURCE}:${userId}`;
}
