import { skills } from "@/contracts/capabilities";
import type { Incident, Resource } from "./types";

export const VOLUNTEER_RULE =
  "Volunteers may only take reviewed, low or moderate priority heating outages, with shelter capability and confirmed no urgent warning, no injury and no cold exposure.";

/**
 * UI hint mirroring the documented server rule (API_SPEC "Frontend integration
 * fields"). The database enforces it on every assignment; its answer wins.
 */
export function eligibility(r: Resource, i: Pick<Incident, "category" | "status" | "facts" | "assessment">): { ok: boolean; reason: string } {
  const need = [i.category, ...skills[i.category]];
  if (!need.some((c) => r.capabilities.includes(c))) return { ok: false, reason: `Needs ${skills[i.category].join(" or ")}` };
  if (!r.available) return { ok: false, reason: "Busy" };
  if (r.type === "volunteer") {
    const f = i.facts;
    const p = i.assessment?.priority;
    const safe =
      r.capabilities.includes("shelter") &&
      i.category === "heating_outage" &&
      f?.urgentWarning === false &&
      f.injured === false &&
      f.coldExposure === false &&
      (p === "low" || p === "moderate");
    if (!safe) return { ok: false, reason: "Volunteer limit" };
  }
  return { ok: true, reason: r.type === "volunteer" ? "Eligible (volunteer)" : "Eligible" };
}
