/**
 * Frontend view of the shared contract. Codex owns `src/contracts`; this file
 * only re-exports it under the names the UI uses.
 */
import { category as categorySchema, status as statusSchema } from "@/contracts";
export type {
  Assessment,
  Facts,
  Incident,
  IncidentEvent,
  ParsedReport,
  ReportInput as CreateReportInput,
  Resource,
  Role,
  Weather as WeatherContext,
  ErrorResponse as ApiErrorBody,
  Category as IncidentCategory,
  Status as IncidentStatus,
} from "@/contracts";
export { emptyFacts } from "@/contracts";

export const INCIDENT_CATEGORIES = categorySchema.options;
export const INCIDENT_STATUSES = statusSchema.options;
