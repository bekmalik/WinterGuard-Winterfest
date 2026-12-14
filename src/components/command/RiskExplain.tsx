"use client";
import { useText } from "@/components/ui/language";
import { Info } from "lucide-react";
import type { IncidentView } from "@/client";
import { SEVERITY, incidentSeverity, timeAgo } from "@/components/ui/meta";
import { RiskScore } from "@/components/ui/primitives";
import { WeatherLine } from "@/components/ui/WeatherLine";

/** Splits "Extreme cold -27°C (+25)" into label + points when present. */
function parseReason(r: string): { label: string; pts: number | null } {
  const m = r.match(/^(.*?)\s*\(\+(\d+)\)\s*$/);
  return m ? { label: m[1], pts: Number(m[2]) } : { label: r, pts: null };
}

export function RiskExplain({ incident, now }: { incident: IncidentView; now: number | null }) {
  const tr = useText();
  const color = SEVERITY[incidentSeverity(incident)].color;
  const reasons = incident.riskReasons.map(parseReason);
  const max = Math.max(1, ...reasons.map((r) => r.pts ?? 0));
  const w = incident.weather;
  const a = incident.assessment;
  return (
    <div>
      <div className="flex items-center gap-4">
        <RiskScore score={incident.riskScore} sev={incidentSeverity(incident)} size="lg" />
        <div className="text-xs leading-relaxed text-ink-muted">
          <p className="font-semibold text-ink">{tr("Suggested priority")}</p>
          <p>{tr("Rule-based suggestion. The coordinator decides; it is not a medical assessment.")}</p>
        </div>
      </div>

      {a?.completeness != null && <div className="mt-3 space-y-1 text-xs"><p>{tr("Known inputs ·")} {a.completeness}%</p><p className="text-review">{a.reviewReasons?.map(tr).join(" · ")}</p><p className="text-ink-muted">{a.uncertainty?.join(" · ")}</p></div>}
      <h3 className="mt-4 mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">{tr("Why this priority")}</h3>
      {reasons.length === 0 ? (
        <p className="text-xs text-ink-faint">{tr("No reasons recorded yet. Run an assessment.")}</p>
      ) : (
        <ul className="space-y-1.5">
          {reasons.map((r, i) => (
            <li key={i} className="grid grid-cols-[1fr_auto] items-center gap-x-3 text-xs">
              <span className={r.label.toLowerCase().includes("review") ? "text-review" : "text-ink"}>{tr(r.label)}</span>
              <span className="tabular font-mono text-ink-muted">{r.pts !== null ? `+${r.pts}` : ""}</span>
              {r.pts !== null && (
                <span aria-hidden className="col-span-2 mt-0.5 h-1 overflow-hidden rounded-full bg-navy-800">
                  <span className="block h-full rounded-full" style={{ width: `${(r.pts / max) * 100}%`, backgroundColor: color, opacity: 0.8 }} />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      <p className="mt-3 flex items-start gap-1.5 text-[11px] text-ink-faint">
        <Info aria-hidden className="mt-px size-3 shrink-0" />
        <span>
          <WeatherLine weather={w} now={now} />{" "}
          {a ? `${tr("Assessed")} ${tr(timeAgo(a.assessedAt, now))} · ${tr("facts")} ${tr(a.provenance.facts)} · ${tr("rules")} ${a.provenance.ruleset}.` : `${tr("Updated")} ${tr(timeAgo(incident.updatedAt, now))}.`}
          {a && a.missingFields.length > 0 && <span className="block text-review">{tr("Missing:")} {a.missingFields.map(field => field.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()).map(tr).join(", ")}</span>}
        </span>
      </p>
    </div>
  );
}
