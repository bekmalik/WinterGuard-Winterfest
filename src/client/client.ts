import type { CreateReportInput, Incident, IncidentEvent, IncidentStatus, ParsedReport, Resource } from "./types";
import type { MeResponse, Assessment } from "@/contracts";
import type { ConfirmedLink, IntelligenceResult, SimulationRequest, SimulationResult } from "./intelligence";

/** Incident as the UI sees it. `events` comes from GET /api/incidents/:id. */
export type IncidentView = Incident & { events?: IncidentEvent[]; history?: Assessment[] };

export type DataSource = "api" | "demo";

export interface WinterGuardClient {
  readonly source: DataSource;
  me(): Promise<MeResponse>;
  listIncidents(): Promise<IncidentView[]>;
  getIncident(id: string): Promise<IncidentView>;
  createReport(input: CreateReportInput, expectedUserId?: string): Promise<IncidentView>;
  parseReport(description: string): Promise<ParsedReport>;
  assess(id: string): Promise<IncidentView>;
  listResources(): Promise<Resource[]>;
  assign(id: string, resourceId: string): Promise<IncidentView>;
  updateStatus(id: string, status: IncidentStatus): Promise<IncidentView>;
  intelligence(): Promise<IntelligenceResult>;
  rejectLink?(input: Pick<ConfirmedLink,"sourceId" | "targetId" | "kind">): Promise<boolean>;
  confirmLink(input: { sourceId: string; targetId: string; kind: "duplicate" | "cascade" }): Promise<ConfirmedLink>;
  simulate(input: SimulationRequest): Promise<SimulationResult>;
  /** Called on any change. Returns an unsubscribe function. */
  subscribe(onChange: () => void): () => void;
}
