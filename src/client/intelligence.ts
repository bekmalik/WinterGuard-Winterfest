import type { Incident, Resource, WeatherContext } from "./types";

/**
 * Response shapes of GET /api/intelligence, POST /api/intelligence/confirm and
 * POST /api/simulation (docs/API_SPEC.md "Coordinator decision-support
 * extensions"). The request schemas live in @/contracts/simulation.
 */
export interface Suggestion {
  sourceId: string;
  targetId: string;
  kind: "duplicate" | "cascade";
  reasons: string[];
  distanceKm: number;
  hours: number;
}

export interface Pairing {
  incidentId: string;
  resourceId: string;
  distanceKm: number | null;
  utility: number;
}

export interface PlanSummary {
  pairs: Pairing[];
  covered: number;
  urgentCovered: number;
  unassigned: string[];
  totalUtility: number;
  knownDistanceKm: number;
  unknownDistances: number;
}

export interface Optimization {
  recommended: PlanSummary;
  nearest: PlanSummary;
  consideredIncidents: number;
  consideredResources: number;
  omittedIncidents: number;
  omittedResources: number;
}

export interface ConfirmedLink {
  id: string;
  sourceId: string;
  targetId: string;
  kind: "duplicate" | "cascade";
  reasons: string[];
  confirmedAt: string;
}

export interface IntelligenceResult {
  fusion: Suggestion[];
  cascades: Suggestion[];
  optimization: Optimization | null;
  confirmedLinks: ConfirmedLink[];
  queueTruncated?: boolean;
}

export interface SimulationRequest {
  scenario: import("@/contracts/simulation").SimulationInput["scenario"];
  hours: number;
  temperatureC: number;
  windKph: number;
  snowfallCm: number;
  incidentCount: number;
  unavailableResourceIds: string[];
  outage: boolean;
}

export interface SimulationResult {
  mode: "simulated";
  elapsedMs: number;
  at: string;
  weather: WeatherContext;
  incidents: Incident[];
  resources: Resource[];
  fusion: Suggestion[];
  cascades: Suggestion[];
  optimization: Optimization;
}

export const linkKey = (a: string, b: string, kind: string) => `${kind}:${a}:${b}`;

export function isConfirmed(s: Suggestion, links: ConfirmedLink[]) {
  return links.some((l) => l.kind === s.kind && l.sourceId === s.sourceId && l.targetId === s.targetId);
}
