"use client";
import { getClient, type IncidentView, type IntelligenceResult, type Resource } from "@/client";
import { useRemote } from "./useRemote";

export function useIncidents() {
  return useRemote<IncidentView[]>("incidents", () => getClient().listIncidents());
}

export function useIncident(id: string | null) {
  return useRemote<IncidentView | null>(`incident:${id}`, () => (id ? getClient().getIncident(id) : Promise.resolve(null)));
}

export function useResources() {
  return useRemote<Resource[]>("resources", () => getClient().listResources(), 30_000);
}

export function useIntelligence(enabled = true) {
  return useRemote<IntelligenceResult | null>(`intelligence:${enabled}`, () => (enabled ? getClient().intelligence() : Promise.resolve(null)), 30_000);
}
