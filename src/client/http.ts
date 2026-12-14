import { subscribeToIncidents } from "@/lib/supabase/subscribe";
import { ApiError } from "./errors";
import type { IncidentView, WinterGuardClient } from "./client";
import type { ConfirmedLink, IntelligenceResult, SimulationResult } from "./intelligence";
import type { ApiErrorBody, ParsedReport, Resource } from "./types";
import type { IncidentResponse, MeResponse } from "@/contracts";

/**
 * Real adapter for docs/API_SPEC.md. Same-origin fetches carry the Supabase
 * SSR session cookies; this adapter never sends roles or secrets.
 */
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", ...init?.headers },
      cache: "no-store",
    });
  } catch {
    throw new ApiError("network_error", "Can't reach WinterGuard. Check your connection.", 0);
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const e = (body as ApiErrorBody | null)?.error;
    throw new ApiError(e?.code ?? `http_${res.status}`, e?.message ?? `Request failed (${res.status}).`, res.status);
  }
  return body as T;
}

const post = (data?: unknown): RequestInit => ({ method: "POST", body: data === undefined ? undefined : JSON.stringify(data) });
const inc = (id: string) => `/api/incidents/${encodeURIComponent(id)}`;
const view = (r: IncidentResponse): IncidentView => ({ ...r.incident, events: r.events, history:r.history });

// One Realtime channel shared by every view; it lives while anyone listens.
const listeners = new Set<() => void>();
let unsubscribeChannel: (() => void) | null = null;
function shared(onChange: () => void) {
  listeners.add(onChange);
  if (!unsubscribeChannel) {
    try {
      unsubscribeChannel = subscribeToIncidents(() => listeners.forEach((l) => l()));
    } catch {
      unsubscribeChannel = null; // misconfigured: polling and focus refetch still work
    }
  }
  return () => {
    listeners.delete(onChange);
    if (listeners.size === 0 && unsubscribeChannel) {
      unsubscribeChannel();
      unsubscribeChannel = null;
    }
  };
}

export function createHttpClient(): WinterGuardClient {
  return {
    source: "api",
    me: () => request<MeResponse>("/api/me"),
    listIncidents: async () => (await request<{ incidents: IncidentView[] }>("/api/incidents")).incidents,
    getIncident: async (id) => view(await request<IncidentResponse>(inc(id))),
    createReport: async (input, expectedUserId) => view(await request<IncidentResponse>("/api/reports", {
      ...post(input),
      headers: expectedUserId ? { "X-WinterGuard-User": expectedUserId } : undefined,
    })),
    parseReport: (description) => request<ParsedReport>("/api/ai/parse", post({ description })),
    assess: async (id) => view(await request<IncidentResponse>(`${inc(id)}/assess`, post({}))),
    listResources: async () => (await request<{ resources: Resource[] }>("/api/resources")).resources,
    assign: async (id, resourceId) => view(await request<IncidentResponse>(`${inc(id)}/assign`, post({ resourceId }))),
    updateStatus: async (id, status) =>
      view(await request<IncidentResponse>(`${inc(id)}/status`, { method: "PATCH", body: JSON.stringify({ status }) })),
    intelligence: () => request<IntelligenceResult>("/api/intelligence"),
    rejectLink: async (input) => (await request<{decision:string}>("/api/intelligence/confirm",post({...input,decision:"rejected"}))).decision==="rejected",
    confirmLink: async (input) => (await request<{ link: ConfirmedLink }>("/api/intelligence/confirm", post(input))).link,
    simulate: (input) => request<SimulationResult>("/api/simulation", post(input)),
    // Supabase Postgres Changes on public.incidents (RLS-scoped). The payload is
    // never used directly: every change triggers a scoped HTTP refetch.
    subscribe: shared,
  };
}
