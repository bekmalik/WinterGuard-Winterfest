"use client";
import { useText } from "@/components/ui/language";
import { CheckCircle2, Eye, MapPinOff } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { IncidentView } from "@/client";
import { isActive } from "@/client/statusFlow";
import { CATEGORY, incidentSeverity, shortId, timeAgo } from "@/components/ui/meta";
import { EmptyState, RiskScore, StatusPill, cx } from "@/components/ui/primitives";

export type QueueFilter = "active" | "review" | "unassigned" | "all";
const FILTERS: { id: QueueFilter; label: string }[] = [
  { id: "active", label: "Active" },
  { id: "review", label: "Review" },
  { id: "unassigned", label: "Unassigned" },
  { id: "all", label: "All" },
];

export function sortByPriority(a: IncidentView, b: IncidentView) {
  const rank = { critical: 4, high: 3, moderate: 2, low: 1, unscored: 0 };
  return rank[incidentSeverity(b)] - rank[incidentSeverity(a)] || (b.riskScore ?? -1) - (a.riskScore ?? -1) || a.createdAt.localeCompare(b.createdAt);
}

export function IncidentQueue({
  incidents,
  selectedId,
  onSelect,
  now,
}: {
  incidents: IncidentView[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  now: number | null;
}) {
  const tr = useText();
  const [filter, setFilter] = useState<QueueFilter>("active");
  const listRef = useRef<HTMLUListElement>(null);

  const counts = useMemo(
    () => ({
      active: incidents.filter((i) => isActive(i.status)).length,
      review: incidents.filter((i) => isActive(i.status) && i.needsReview).length,
      unassigned: incidents.filter((i) => i.status === "submitted" || i.status === "under_review").length,
      all: incidents.length,
    }),
    [incidents],
  );

  const rows = useMemo(() => {
    const f = incidents.filter((i) =>
      filter === "all"
        ? true
        : filter === "review"
          ? isActive(i.status) && i.needsReview
          : filter === "unassigned"
            ? i.status === "submitted" || i.status === "under_review"
            : isActive(i.status),
    );
    return f.sort(sortByPriority);
  }, [incidents, filter]);

  // j/k keyboard navigation across the queue
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input,textarea,select,[contenteditable]")) return;
      if (e.key !== "j" && e.key !== "k") return;
      const idx = rows.findIndex((r) => r.id === selectedId);
      const next = rows[Math.min(rows.length - 1, Math.max(0, idx + (e.key === "j" ? 1 : -1)))];
      if (next) {
        onSelect(next.id);
        listRef.current?.querySelector<HTMLElement>(`[data-id="${next.id}"]`)?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rows, selectedId, onSelect]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div role="tablist" aria-label={tr("Filter incidents")} className="flex shrink-0 gap-1 border-b border-line p-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            role="tab"
            aria-selected={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={cx(
              "flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium",
              filter === f.id ? "bg-navy-700 text-ink" : "text-ink-muted hover:bg-navy-800 hover:text-ink",
            )}
          >
            {tr(f.label)}
            <span className={cx("tabular rounded px-1 font-mono text-[10px]", f.id === "review" && counts.review ? "bg-review/20 text-review" : "bg-navy-800 text-ink-faint")}>
              {counts[f.id]}
            </span>
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={CheckCircle2} title={tr("Nothing here")} body={filter === "review" ? tr("No incidents waiting for human review.") : tr("No incidents match this filter.")} />
      ) : (
        <ul ref={listRef} className="scroll-thin min-h-0 flex-1 overflow-y-auto" aria-label={tr("Incident queue, highest priority first")}>
          {rows.map((i) => {
            const M = CATEGORY[i.category];
            const sel = i.id === selectedId;
            return (
              <li key={i.id}>
                <button
                  data-id={i.id}
                  onClick={() => onSelect(i.id)}
                  aria-current={sel ? "true" : undefined}
                  className={cx(
                    "group flex w-full gap-3 border-b border-l-2 border-b-line px-3 py-2.5 text-left transition-colors",
                    sel ? "border-l-ice-300 bg-navy-800" : "border-l-transparent hover:bg-navy-850",
                    !isActive(i.status) && "opacity-60",
                  )}
                >
                  <RiskScore score={i.riskScore} sev={incidentSeverity(i)} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <M.icon aria-hidden className="size-3.5 shrink-0 text-ice-300" />
                      <span className="truncate text-sm font-medium text-ink">{tr(M.short)}</span>
                      <span className="font-mono text-[10px] text-ink-faint">#{shortId(i.id)}</span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-xs text-ink-muted">{i.description}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <StatusPill status={i.status} />
                      {i.needsReview && isActive(i.status) && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase text-review">
                          <Eye aria-hidden className="size-3" /> {tr("Review")}
                        </span>
                      )}
                      {i.latitude === null && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-ink-faint">
                          <MapPinOff aria-hidden className="size-3" /> {tr("No location")}
                        </span>
                      )}
                      <span className="ml-auto text-[10px] text-ink-faint">{tr(timeAgo(i.createdAt, now))}</span>
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
