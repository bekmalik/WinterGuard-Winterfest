import { z } from "zod";

export const category = z.enum(["vehicle_stranded", "heating_outage", "power_outage", "blocked_road", "cold_exposure", "other"]);
export const status = z.enum(["submitted", "under_review", "assigned", "accepted", "in_progress", "resolved", "cancelled"]);
export const role = z.enum(["citizen", "coordinator", "responder"]);
export type Category = z.infer<typeof category>;
export type Status = z.infer<typeof status>;
export type Role = z.infer<typeof role>;

const flag = z.boolean().nullable();
export const facts = z.strictObject({
  peopleCount: z.number().int().min(0).max(100000).nullable(),
  heatingAvailable: flag, childPresent: flag, vulnerablePresent: flag,
  injured: flag, urgentWarning: flag, isolated: flag, coldExposure: flag,
  details: z.array(z.string().trim().min(1).max(300)).max(12),
});
export const emptyFacts = (): Facts => ({
  peopleCount: null, heatingAvailable: null, childPresent: null, vulnerablePresent: null,
  injured: null, urgentWarning: null, isolated: null, coldExposure: null, details: [],
});
export type Facts = z.infer<typeof facts>;
export const description = z.string().trim().min(1).max(4000);
export const reportInput = z.strictObject({
  description, category, latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(), clientRequestId: z.uuid(),
  facts: facts.optional(), factsConfirmed: z.literal(true).optional(),
}).refine(r => (r.latitude === null) === (r.longitude === null), "Provide both coordinates or neither.")
  .refine(r => !r.facts || r.factsConfirmed === true, "Confirm extracted facts before submitting.");
export type ReportInput = z.infer<typeof reportInput>;
export const parseInput = z.strictObject({ description });
export const parsedReport = facts.extend({ category, missingFields: z.array(z.string().max(100)).max(24) });
export type ParsedReport = z.infer<typeof parsedReport> & {evidence?:Record<string,string[]>; clarify?:string[]};
export const assignInput = z.strictObject({ resourceId: z.uuid() });
export const statusInput = z.strictObject({ status });
export const assessInput = z.union([z.strictObject({}), z.strictObject({ facts, factsConfirmed: z.literal(true) })]);

export interface Weather {
  temperatureC: number | null;
  windKph: number | null;
  fetchedAt: string | null;
  source?: "live" | "stale" | "simulated" | "unavailable";
  apparentTemperatureC?: number | null;
  snowfallCm?: number | null;
  weatherCode?: number | null;
  observedAt?: string | null;
}
export interface Assessment {
  score: number;
  priority: "low" | "moderate" | "high" | "urgent";
  reasons: string[];
  missingFields: string[];
  assessedAt: string;
  provenance: { facts: "confirmed" | "synthetic" | "unknown"; weather: NonNullable<Weather["source"]>; ruleset: string };
  needsReview: boolean;
  completeness?: number;
  uncertainty?: string[];
  waitingHours?: number;
  reviewReasons?: string[];
}
export interface Incident {
  id: string; category: Category; description: string;
  latitude: number | null; longitude: number | null; status: Status;
  riskScore: number | null; riskReasons: string[]; needsReview: boolean;
  createdAt: string; updatedAt: string; weather: Weather | null;
  assignedResourceId?: string | null; facts?: Facts; assessment?: Assessment; urgentAdvice?: string | null;
}
export interface Resource {
  id: string; name: string; type: "professional" | "volunteer"; available: boolean; capabilities: string[];
  latitude?: number | null; longitude?: number | null;
}
export interface IncidentEvent { id: string; kind: string; status: Status; createdAt: string }
export interface IncidentResponse { incident: Incident; events?: IncidentEvent[]; history?: Assessment[] }
export interface IncidentsResponse { incidents: Incident[] }
export interface ResourcesResponse { resources: Resource[] }
export interface ErrorResponse { error: { code: string; message: string } }

export interface MeResponse { userId: string; role: Role; resourceId: string | null }
