"use client";
import { useText } from "@/components/ui/language";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Check, Circle, FileQuestion, RefreshCw } from "lucide-react";
import type { IncidentStatus } from "@/client";
import { errorMessage } from "@/client";
import { useIncident } from "@/hooks/useIncidents";
import { useNow } from "@/hooks/useNow";
import { CATEGORY, STATUS, shortId, timeAgo } from "@/components/ui/meta";
import { EmptyState, ErrorState, LoadingRows, StatusPill, cx } from "@/components/ui/primitives";
import { UrgentNotice } from "./UrgentNotice";
import { EventTimeline } from "@/components/command/IncidentFacts";
import { UrgentAdvice } from "@/components/ui/UrgentAdvice";

const STEPS: IncidentStatus[] = ["submitted", "under_review", "assigned", "accepted", "in_progress", "resolved"];

export function TrackReport() {
  const tr = useText();
  const id = useSearchParams().get("id");
  const { data: inc, error, loading, refresh, syncedAt } = useIncident(id);
  const now = useNow(15_000);

  if (!id) return <EmptyState icon={FileQuestion} title={tr("No report selected")} body="Open a report from your list." />;
  if (loading && !inc) return <LoadingRows rows={3} />;
  if (error && !inc) return <ErrorState message={errorMessage(error)} onRetry={() => void refresh()} />;
  if (!inc) return <EmptyState icon={FileQuestion} title={tr("Report not found")} />;

  const M = CATEGORY[inc.category];
  const reached = inc.status === "cancelled" ? -1 : STEPS.indexOf(inc.status);

  return (
    <div className="space-y-5">
      <Link href="/report" className="inline-flex items-center gap-1 text-sm text-ice-300 hover:underline">
        <ArrowLeft aria-hidden className="size-4" /> {tr("New report")}
      </Link>

      <UrgentAdvice text={inc.urgentAdvice} />

      <div className="rounded-xl border border-ok/40 bg-ok-bg/50 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold text-ok">
          <Check aria-hidden className="size-4" /> {tr("Report delivered to WinterGuard coordinators")}
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          {tr("Reference")} <span className="font-mono text-ink">#{shortId(inc.id)}</span>{tr(". Delivered does not mean help is on the way. Keep this page open for updates.")}
        </p>
      </div>

      <div className="rounded-xl border border-line bg-navy-900 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <M.icon aria-hidden className="size-5 text-ice-300" />
            <h1 className="text-lg font-semibold">{tr(M.label)}</h1>
          </div>
          <StatusPill status={inc.status} />
        </div>
        <p className="mt-2 text-base font-medium text-ink" aria-live="polite">
          {tr(STATUS[inc.status].citizen)}
        </p>
        <ol className="mt-5 space-y-0" aria-label={tr("Progress")}>
          {STEPS.map((s, i) => {
            const done = i <= reached;
            const current = i === reached;
            return (
              <li key={s} className="relative flex gap-3 pb-4 last:pb-0">
                {i < STEPS.length - 1 && (
                  <span aria-hidden className={cx("absolute left-[9px] top-5 h-full w-px", i < reached ? "bg-ok" : "bg-line-strong")} />
                )}
                <span className={cx("relative z-10 grid size-[19px] place-items-center rounded-full", done ? "bg-ok text-navy-950" : "bg-navy-800 ring-1 ring-line-strong")}>
                  {done ? <Check aria-hidden className="size-3" /> : <Circle aria-hidden className="size-2 text-ink-faint" />}
                </span>
                <span className={cx("text-sm", current ? "font-semibold text-ink" : done ? "text-ink-muted" : "text-ink-faint")}>
                  {tr(STATUS[s].label)}
                  {current && <span className="sr-only"> {tr("(current)")}</span>}
                </span>
              </li>
            );
          })}
        </ol>
        <p className="mt-4 flex items-center gap-1.5 text-[11px] text-ink-faint">
          <RefreshCw aria-hidden className="size-3" /> {tr("Updated")} {syncedAt ? timeAgo(new Date(syncedAt).toISOString(), now ?? syncedAt) : "…"} {tr("· sent")}{" "}
          {tr(timeAgo(inc.createdAt, now))}
        </p>
      </div>

      {inc.events && inc.events.length > 0 && (
        <section className="rounded-xl border border-line bg-navy-900 p-4" aria-labelledby="hist">
          <h2 id="hist" className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
            {tr("History")}
          </h2>
          <EventTimeline events={inc.events} now={now} />
        </section>
      )}

      <UrgentNotice />
    </div>
  );
}
