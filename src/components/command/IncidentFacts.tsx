"use client";
import { useText } from "@/components/ui/language";
import { CheckCircle2 } from "lucide-react";
import type { Facts, IncidentEvent } from "@/client";
import { STATUS, timeAgo } from "@/components/ui/meta";

const LABELS: [keyof Facts, string][] = [
  ["heatingAvailable", "Heating available"],
  ["childPresent", "Child present"],
  ["vulnerablePresent", "Vulnerable person"],
  ["injured", "Injured"],
  ["isolated", "Isolated"],
  ["coldExposure", "Cold exposure"],
  ["urgentWarning", "Urgent warning"],
];

/** Facts the citizen confirmed (API_SPEC additive fields). */
export function FactsList({ facts }: { facts: Facts | undefined }) {
  const tr = useText();
  if (!facts) return null;
  const known = LABELS.filter(([k]) => facts[k] !== null && facts[k] !== undefined);
  if (facts.peopleCount === null && !known.length && !facts.details.length) return null;
  return (
    <div className="mt-3 rounded-md border border-line bg-navy-850 p-2.5">
      <p className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-ok">
        <CheckCircle2 aria-hidden className="size-3" /> {tr("Confirmed by reporter")}
      </p>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        {facts.peopleCount !== null && (
          <div className="flex justify-between gap-2">
            <dt className="text-ink-muted">{tr("People")}</dt>
            <dd className="font-mono text-ink">{facts.peopleCount}</dd>
          </div>
        )}
        {known.map(([k, label]) => (
          <div key={k} className="flex justify-between gap-2">
            <dt className="text-ink-muted">{tr(label)}</dt>
            <dd className={facts[k] && k !== "heatingAvailable" ? "font-semibold text-review" : "text-ink"}>{facts[k] ? tr("Yes") : tr("No")}</dd>
          </div>
        ))}
      </dl>
      {facts.details.length > 0 && (
        <ul className="mt-1.5 list-disc pl-4 text-xs text-ink-muted">
          {facts.details.map((d, i) => (
            <li key={i}>{d}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

const KIND: Record<string, string> = {
  reported: "Report received",
  assessed: "Priority assessed",
  assigned: "Team assigned",
  assignment_withdrawn: "Assignment withdrawn (safety re-check)",
  status_changed: "Status changed",
  duplicate_confirmed: "Linked as duplicate by coordinator",
  cascade_confirmed: "Linked as cascade by coordinator",
};
const kindLabel = (k: string) => KIND[k] ?? k.replace(/^status:/, "Status changed by ").replace(/^assigned:/, "Assigned to ").replace(/^linked:/, "Linked: ").replaceAll("_", " ");

export function EventTimeline({ events, now }: { events: IncidentEvent[]; now: number | null }) {
  const tr = useText();
  return (
    <ol className="space-y-2 border-l border-line-strong pl-3">
      {events.map((e) => (
        <li key={e.id} className="relative text-xs">
          <span aria-hidden className="absolute -left-[16.5px] top-1 size-2 rounded-full bg-ice-300" />
          <span className="font-medium text-ink">{tr(kindLabel(e.kind))}</span>{" "}
          <span className="text-ink-faint">
            · {tr(STATUS[e.status].label)} · {tr(timeAgo(e.createdAt, now))}
          </span>
        </li>
      ))}
    </ol>
  );
}
