import type { Role } from "../types";

/**
 * Demo-only identity switcher. With the real API, identity and role come from
 * the Supabase session and are verified server-side; the client can never
 * choose its role.
 */
export interface DemoSession {
  role: Role;
  /** Which responder unit this demo user acts as. */
  resourceId: string | null;
}

export const DEMO_SESSION_KEY = "wg.demo.session.v1";
export const DEFAULT_DEMO_SESSION: DemoSession = { role: "coordinator", resourceId: "res-heat-1" };

export function getDemoSession(): DemoSession {
  if (typeof window === "undefined") return DEFAULT_DEMO_SESSION;
  try {
    return { ...DEFAULT_DEMO_SESSION, ...JSON.parse(localStorage.getItem(DEMO_SESSION_KEY) ?? "{}") };
  } catch {
    return DEFAULT_DEMO_SESSION;
  }
}

export function setDemoSession(patch: Partial<DemoSession>) {
  localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify({ ...getDemoSession(), ...patch }));
  window.dispatchEvent(new Event("wg-local"));
}
