import type { IncidentStatus, Role } from "./types";

/**
 * UI hints only: which status buttons to offer each role. The server is the
 * authority on transitions and permissions (API_SPEC: PATCH /status).
 */
const NEXT: Record<IncidentStatus, Partial<Record<Role, IncidentStatus[]>>> = {
  submitted: { coordinator: ["under_review", "cancelled"] },
  under_review: { coordinator: ["cancelled"] },
  assigned: { responder: ["accepted"], coordinator: ["cancelled"] },
  accepted: { responder: ["in_progress"], coordinator: ["cancelled"] },
  in_progress: { responder: ["resolved"], coordinator: ["resolved"] },
  resolved: {},
  cancelled: {},
};

export function nextStatuses(status: IncidentStatus, role: Role): IncidentStatus[] {
  return NEXT[status][role] ?? [];
}

export function canTransition(from: IncidentStatus, to: IncidentStatus, role: Role): boolean {
  return nextStatuses(from, role).includes(to);
}

export const ACTIVE_STATUSES: IncidentStatus[] = ["submitted", "under_review", "assigned", "accepted", "in_progress"];
export const isActive = (s: IncidentStatus) => ACTIVE_STATUSES.includes(s);
/** API_SPEC: assignment is an explicit decision after moving the incident to under_review. */
export const canAssign = (s: IncidentStatus) => s === "under_review";
