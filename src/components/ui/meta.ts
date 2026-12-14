import {
  CarFront,
  CircleHelp,
  Construction,
  Flame,
  type LucideIcon,
  Snowflake,
  ZapOff,
} from "lucide-react";
import type { IncidentCategory, IncidentStatus } from "@/client";

export const CATEGORY: Record<IncidentCategory, { label: string; short: string; icon: LucideIcon; hint: string }> = {
  cold_exposure: { label: "Person in the cold", short: "Cold exposure", icon: Snowflake, hint: "Someone outside, freezing or unwell" },
  heating_outage: { label: "No heating", short: "Heating outage", icon: Flame, hint: "Home or building has lost heat" },
  vehicle_stranded: { label: "Stuck vehicle", short: "Vehicle stranded", icon: CarFront, hint: "Car or bus stuck in snow" },
  power_outage: { label: "Power outage", short: "Power outage", icon: ZapOff, hint: "No electricity" },
  blocked_road: { label: "Blocked road", short: "Blocked road", icon: Construction, hint: "Snow or ice blocking a road" },
  other: { label: "Something else", short: "Other", icon: CircleHelp, hint: "Any other winter hazard" },
};

export const STATUS: Record<IncidentStatus, { label: string; tone: Tone; citizen: string }> = {
  submitted: { label: "Submitted", tone: "ice", citizen: "Received by coordinators. Waiting for review." },
  under_review: { label: "Under review", tone: "review", citizen: "A coordinator is reviewing your report." },
  assigned: { label: "Assigned", tone: "ice", citizen: "A volunteer/utility team has been assigned." },
  accepted: { label: "Accepted", tone: "ok", citizen: "The assigned team accepted the task." },
  in_progress: { label: "In progress", tone: "ok", citizen: "The team is working on it." },
  resolved: { label: "Resolved", tone: "neutral", citizen: "Marked as resolved." },
  cancelled: { label: "Cancelled", tone: "neutral", citizen: "This report was closed." },
};

export type Tone = "critical" | "high" | "review" | "ok" | "ice" | "neutral";

export type Severity = "critical" | "high" | "moderate" | "low" | "unscored";
export function severity(score: number | null): Severity {
  if (score === null) return "unscored";
  if (score >= 75) return "critical";
  if (score >= 50) return "high";
  if (score >= 25) return "moderate";
  return "low";
}

/** Server priority wins when present (assessment.priority); score bands otherwise (demo). */
export function incidentSeverity(i: { riskScore: number | null; assessment?: { priority: "low" | "moderate" | "high" | "urgent" } }): Severity {
  const p = i.assessment?.priority;
  if (p) return p === "urgent" ? "critical" : p;
  return severity(i.riskScore);
}

export const SEVERITY: Record<Severity, { label: string; tone: Tone; color: string }> = {
  critical: { label: "Critical", tone: "critical", color: "#ff5a67" },
  high: { label: "High", tone: "high", color: "#ff9248" },
  moderate: { label: "Moderate", tone: "review", color: "#f6b941" },
  low: { label: "Low", tone: "ice", color: "#7ccbff" },
  unscored: { label: "Unscored", tone: "neutral", color: "#9aabc4" },
};

export function timeAgo(iso: string, now: number | null): string {
  if (now === null) return "";
  const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} h ${m % 60} min ago` : `${Math.floor(h / 24)} d ago`;
}

export function shortId(id: string) {
  return id.replace(/^inc-/, "").slice(0, 8).toUpperCase();
}
